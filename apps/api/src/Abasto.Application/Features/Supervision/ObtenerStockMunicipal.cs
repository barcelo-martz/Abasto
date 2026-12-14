using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Enums;
using Abasto.Domain.Rules;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Supervision;

public sealed record FarmaciaMunicipalDto(Guid Id, string Codigo, string Nombre, EstadoUnidad Estado);

public sealed record ProductoMunicipalDto(
    Guid Id, string Codigo, string Nombre, string? Concentracion, string Categoria, UnidadInventario UnidadInventario);

/// <summary>Lo que una farmacia tiene de un producto.</summary>
/// <param name="Cantidad">Toda la existencia, incluida la de lotes vencidos.</param>
public sealed record ExistenciaMunicipalDto(
    Guid FarmaciaId, Guid ProductoId, decimal Cantidad, decimal CantidadVencida, decimal? Minimo, decimal? Maximo,
    EstadoDisponibilidad EstadoDisponibilidad, NivelConfianza NivelConfianza, DateTime UltimaActualizacionEn)
{
    internal static ExistenciaMunicipalDto Calcular(
        Guid farmaciaId, Guid productoId, decimal cantidad, decimal vencida, decimal? minimo, decimal? maximo,
        DateTime actualizadaEn, DateTime ahora, UmbralesInventario umbrales) => new(
        farmaciaId, productoId, cantidad, vencida, minimo, maximo,
        ReglasInventario.CalcularDisponibilidad(cantidad - vencida, minimo, maximo, umbrales.BajoPct),
        ReglasInventario.CalcularConfianza(
            actualizadaEn, ahora, umbrales.HorasVerificada, umbrales.HorasDesactualizada),
        actualizadaEn);
}

/// <summary>
/// Farmacias y productos van una sola vez y las existencias los enlazan, para no repetir sus nombres en cada fila.
/// </summary>
public sealed record StockMunicipalDto(
    string Municipio, IReadOnlyList<FarmaciaMunicipalDto> Farmacias, IReadOnlyList<ProductoMunicipalDto> Productos,
    IReadOnlyList<ExistenciaMunicipalDto> Existencias);

/// <summary>Existencias de todas las farmacias del municipio del supervisor. El municipio sale de su cuenta.</summary>
public sealed record ObtenerStockMunicipalQuery : IRequest<StockMunicipalDto>;

public sealed class ObtenerStockMunicipalHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<ObtenerStockMunicipalQuery, StockMunicipalDto>
{
    public async Task<StockMunicipalDto> Handle(ObtenerStockMunicipalQuery q, CancellationToken ct)
    {
        if (actual.Rol != RolUsuario.SupervisorMunicipal || actual.MunicipioId is not { } municipioId)
            throw new ProhibidoException("Solo el supervisor consulta el stock de su municipio.");

        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        var visibles = alcance.FarmaciasVisibles().AsNoTracking();

        var municipio = await db.Municipios.Where(m => m.Id == municipioId).Select(m => m.Nombre).SingleAsync(ct);
        var farmacias = await visibles.OrderBy(f => f.Nombre)
            .Select(f => new FarmaciaMunicipalDto(f.Id, f.Codigo, f.Nombre, f.Estado))
            .ToListAsync(ct);

        // Un producto retirado del catálogo solo interesa mientras quede algo de él
        var inventarios = db.Inventarios.AsNoTracking()
            .Where(i => visibles.Any(f => f.Id == i.FarmaciaId) && (i.Producto.Activo || i.Cantidad > 0));
        var filas = await inventarios
            .Select(i => new
            {
                FarmaciaId = i.FarmaciaId!.Value,
                i.ProductoId,
                i.Cantidad,
                Vencida = i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad),
                i.Minimo,
                i.Maximo,
                i.UltimaActualizacionEn,
            })
            .ToListAsync(ct);
        var productos = await db.Productos.AsNoTracking()
            .Where(p => inventarios.Any(i => i.ProductoId == p.Id))
            .OrderBy(p => p.Nombre).ThenBy(p => p.Codigo)
            .Select(p => new ProductoMunicipalDto(
                p.Id, p.Codigo, p.Nombre, p.Concentracion, p.Categoria.Nombre, p.UnidadInventario))
            .ToListAsync(ct);

        return new StockMunicipalDto(
            municipio, farmacias, productos,
            filas.Select(i => ExistenciaMunicipalDto.Calcular(
                i.FarmaciaId, i.ProductoId, i.Cantidad, i.Vencida, i.Minimo, i.Maximo,
                i.UltimaActualizacionEn, ahora, umbrales)).ToList());
    }
}
