using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Enums;
using Abasto.Domain.Rules;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Catalogo;

public enum OrdenLista { Cobertura, Distancia }

/// <param name="ProductoIds">Los medicamentos de la lista, de 1 a 15.</param>
/// <param name="Orden">Primero las que tienen más de la lista, o las más cercanas (pide la ubicación).</param>
public sealed record CoberturaListaRequest(
    IReadOnlyList<Guid> ProductoIds, Guid? MunicipioId = null, double? Latitud = null, double? Longitud = null,
    OrdenLista Orden = OrdenLista.Cobertura);

/// <summary>Un medicamento de la lista y en cuántas farmacias del ámbito hay.</summary>
public sealed record ProductoListaDto(
    Guid ProductoId, string Nombre, string? Concentracion, UnidadInventario UnidadInventario,
    int FarmaciasConExistencia);

/// <summary>Lo que una farmacia tiene de un medicamento de la lista.</summary>
public sealed record ProductoEnFarmaciaDto(
    Guid ProductoId, decimal Disponible, EstadoDisponibilidad EstadoDisponibilidad, NivelConfianza NivelConfianza,
    DateTime UltimaActualizacionEn);

/// <param name="Cubre">Cuántos medicamentos de la lista tiene.</param>
/// <param name="Productos">Solo los que tiene; los demás de la lista le faltan.</param>
public sealed record CoberturaFarmaciaDto(
    Guid FarmaciaId, string Nombre, string Direccion, string Municipio, string? Telefono, double Latitud,
    double Longitud, double? DistanciaMetros, int Cubre, IReadOnlyList<ProductoEnFarmaciaDto> Productos);

/// <param name="TotalFarmacias">Todas las que tienen al menos uno, aunque solo vengan las primeras.</param>
public sealed record CoberturaListaDto(
    IReadOnlyList<ProductoListaDto> Productos, int TotalFarmacias, IReadOnlyList<CoberturaFarmaciaDto> Farmacias);

/// <summary>
/// Qué farmacias cubren más de una lista de medicamentos (HU-7). Solo cuentan las farmacias en servicio y lo que se
/// puede entregar, sin lo vencido.
/// </summary>
public sealed record CoberturaListaQuery(CoberturaListaRequest Datos) : IRequest<CoberturaListaDto>;

public sealed class CoberturaListaValidator : AbstractValidator<CoberturaListaQuery>
{
    public const int MaximoProductos = 15;

    public CoberturaListaValidator()
    {
        RuleFor(x => x.Datos.ProductoIds).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Añade al menos un medicamento a la lista.")
            .Must(ids => ids.Count <= MaximoProductos)
            .WithMessage($"La lista admite hasta {MaximoProductos} medicamentos.")
            .OverridePropertyName("productoIds");
        RuleFor(x => x.Datos.Latitud).InclusiveBetween(-90, 90).OverridePropertyName("latitud");
        RuleFor(x => x.Datos.Longitud).InclusiveBetween(-180, 180).OverridePropertyName("longitud");
        RuleFor(x => x.Datos).Must(d => d.Latitud.HasValue == d.Longitud.HasValue)
            .WithMessage("La latitud y la longitud van juntas.").OverridePropertyName("latitud");
        RuleFor(x => x.Datos.Orden)
            .Must((x, orden) => orden != OrdenLista.Distancia || x.Datos.Latitud.HasValue)
            .WithMessage("Para ordenar por cercanía hace falta tu ubicación.").OverridePropertyName("orden");
    }
}

public sealed class CoberturaListaHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<CoberturaListaQuery, CoberturaListaDto>
{
    private const int Maximo = 30;

    public async Task<CoberturaListaDto> Handle(CoberturaListaQuery q, CancellationToken ct)
    {
        var (productos, cobertura) = await CoberturaFarmacias.CalcularAsync(db, reloj, q.Datos, ct);
        IOrdenFarmacias orden = q.Datos.Orden == OrdenLista.Distancia ? new OrdenPorDistancia() : new OrdenPorCobertura();
        return new CoberturaListaDto(productos, cobertura.Count, orden.Ordenar(cobertura).Take(Maximo).ToList());
    }
}

/// <summary>
/// Lo que cada farmacia en servicio tiene de una lista. Lo usan la consulta de la lista (HU-7) y el planificador de
/// recorrido.
/// </summary>
internal static class CoberturaFarmacias
{
    /// <returns>Los medicamentos de la lista, en su orden, y las farmacias que tienen al menos uno, sin ordenar.</returns>
    public static async Task<(IReadOnlyList<ProductoListaDto> Productos, IReadOnlyList<CoberturaFarmaciaDto> Farmacias)>
        CalcularAsync(IAbastoDbContext db, TimeProvider reloj, CoberturaListaRequest datos, CancellationToken ct)
    {
        var ids = datos.ProductoIds.Distinct().ToList();
        var hoy = reloj.HoyEnCuba();
        var ahora = reloj.GetUtcNow().UtcDateTime;
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);

        var productos = await db.Productos.AsNoTracking()
            .Where(p => ids.Contains(p.Id) && p.Activo)
            .Select(p => new { p.Id, p.Nombre, p.Concentracion, p.UnidadInventario })
            .ToListAsync(ct);

        var farmacias = db.Farmacias.Where(f => f.Estado == EstadoUnidad.Activa);
        if (datos.MunicipioId is { } municipioId) farmacias = farmacias.Where(f => f.MunicipioId == municipioId);
        var existencias = await db.Inventarios.AsNoTracking()
            .Where(i => ids.Contains(i.ProductoId) && i.Producto.Activo && farmacias.Any(f => f.Id == i.FarmaciaId))
            .Select(i => new
            {
                FarmaciaId = i.FarmaciaId!.Value,
                i.ProductoId,
                Disponible = i.Cantidad - i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad),
                i.Minimo,
                i.Maximo,
                i.UltimaActualizacionEn,
            })
            .ToListAsync(ct);
        var conExistencia = existencias.Where(e => e.Disponible > 0).ToList();

        var deFarmacias = conExistencia.Select(e => e.FarmaciaId).Distinct().ToList();
        var fichas = await db.Farmacias.AsNoTracking()
            .Where(f => deFarmacias.Contains(f.Id))
            .Select(f => new { f.Id, f.Nombre, f.Direccion, Municipio = f.Municipio.Nombre, f.Telefono, f.Ubicacion })
            .ToDictionaryAsync(f => f.Id, ct);

        var cobertura = conExistencia.GroupBy(e => e.FarmaciaId).Select(g =>
        {
            var f = fichas[g.Key];
            var lat = f.Ubicacion.Y;
            var lng = f.Ubicacion.X;
            return new CoberturaFarmaciaDto(
                f.Id, f.Nombre, f.Direccion, f.Municipio, f.Telefono, lat, lng,
                datos.Latitud is { } desdeLat && datos.Longitud is { } desdeLng
                    ? Distancia.Metros(desdeLat, desdeLng, lat, lng)
                    : null,
                g.Count(),
                g.Select(e => new ProductoEnFarmaciaDto(
                        e.ProductoId, e.Disponible,
                        ReglasInventario.CalcularDisponibilidad(e.Disponible, e.Minimo, e.Maximo, umbrales.BajoPct),
                        ReglasInventario.CalcularConfianza(
                            e.UltimaActualizacionEn, ahora, umbrales.HorasVerificada, umbrales.HorasDesactualizada),
                        DateTime.SpecifyKind(e.UltimaActualizacionEn, DateTimeKind.Utc)))
                    .ToList());
        }).ToList();

        var porProducto = conExistencia.GroupBy(e => e.ProductoId).ToDictionary(g => g.Key, g => g.Count());
        var lista = productos
            .OrderBy(p => ids.IndexOf(p.Id))
            .Select(p => new ProductoListaDto(
                p.Id, p.Nombre, p.Concentracion, p.UnidadInventario, porProducto.GetValueOrDefault(p.Id)))
            .ToList();
        return (lista, cobertura);
    }
}

/// <summary>Criterio para ordenar las farmacias de una consulta. Se elige uno según lo que pide la persona.</summary>
public interface IOrdenFarmacias
{
    IEnumerable<CoberturaFarmaciaDto> Ordenar(IEnumerable<CoberturaFarmaciaDto> farmacias);
}

/// <summary>Primero las que tienen más de la lista; a igual cobertura, la más cercana.</summary>
public sealed class OrdenPorCobertura : IOrdenFarmacias
{
    public IEnumerable<CoberturaFarmaciaDto> Ordenar(IEnumerable<CoberturaFarmaciaDto> farmacias) =>
        farmacias.OrderByDescending(f => f.Cubre)
            .ThenBy(f => f.DistanciaMetros ?? double.MaxValue)
            .ThenBy(f => f.Nombre);
}

/// <summary>Primero las más cercanas; a igual distancia, la que tiene más de la lista.</summary>
public sealed class OrdenPorDistancia : IOrdenFarmacias
{
    public IEnumerable<CoberturaFarmaciaDto> Ordenar(IEnumerable<CoberturaFarmaciaDto> farmacias) =>
        farmacias.OrderBy(f => f.DistanciaMetros ?? double.MaxValue)
            .ThenByDescending(f => f.Cubre)
            .ThenBy(f => f.Nombre);
}

internal static class Distancia
{
    private const double RadioTierraMetros = 6_371_000;

    /// <summary>En línea recta, sobre la superficie de la Tierra.</summary>
    public static double Metros(double lat1, double lng1, double lat2, double lng2)
    {
        double Rad(double grados) => grados * Math.PI / 180;
        var a = Math.Pow(Math.Sin(Rad(lat2 - lat1) / 2), 2)
            + Math.Cos(Rad(lat1)) * Math.Cos(Rad(lat2)) * Math.Pow(Math.Sin(Rad(lng2 - lng1) / 2), 2);
        return 2 * RadioTierraMetros * Math.Asin(Math.Sqrt(a));
    }
}
