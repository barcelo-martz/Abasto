using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Distribuciones;

/// <param name="Productos">Productos distintos que lleva.</param>
/// <param name="CerradaEn">Cuándo se confirmó o se canceló; nulo mientras está en camino.</param>
public sealed record DistribucionResumenDto(
    Guid Id, string Codigo, EstadoDistribucion Estado, string Almacen, Guid FarmaciaId, string Farmacia,
    int Productos, decimal MontoTotal, DateTime RegistradaEn, DateTime? CerradaEn);

/// <param name="PrecioUnitario">A cómo sale del almacén.</param>
/// <param name="PrecioFarmacia">Precio que ya tiene en la farmacia; nulo si el producto es nuevo en ella.</param>
public sealed record DistribucionLineaDto(
    Guid Id, Guid ProductoId, string Codigo, string Nombre, string? Concentracion, UnidadInventario UnidadInventario,
    string Lote, DateOnly? FechaVencimiento, decimal CantidadEnviada, decimal? CantidadRecibida,
    decimal PrecioUnitario, decimal MontoTotal, decimal? PrecioFarmacia);

public sealed record DistribucionDto(
    Guid Id, string Codigo, EstadoDistribucion Estado, string Almacen, Guid FarmaciaId, string Farmacia,
    decimal MontoTotal, string RegistradaPor, DateTime RegistradaEn, string? ConfirmadaPor, DateTime? CerradaEn,
    string? Observaciones, string? NotaCierre, IReadOnlyList<DistribucionLineaDto> Lineas);

/// <summary>Distribuciones del alcance de quien consulta, de la más reciente a la más antigua.</summary>
public sealed record ListarDistribucionesQuery(EstadoDistribucion? Estado, int Pagina, int TamanoPagina)
    : IRequest<PaginaDto<DistribucionResumenDto>>;

public sealed class ListarDistribucionesValidator : AbstractValidator<ListarDistribucionesQuery>
{
    public ListarDistribucionesValidator()
    {
        RuleFor(q => q.Pagina).GreaterThan(0);
        RuleFor(q => q.TamanoPagina).InclusiveBetween(1, 100);
    }
}

public sealed class ListarDistribucionesHandler(AlcanceService alcance)
    : IRequestHandler<ListarDistribucionesQuery, PaginaDto<DistribucionResumenDto>>
{
    public async Task<PaginaDto<DistribucionResumenDto>> Handle(ListarDistribucionesQuery q, CancellationToken ct)
    {
        var distribuciones = alcance.DistribucionesVisibles().AsNoTracking();
        if (q.Estado is { } estado) distribuciones = distribuciones.Where(d => d.Estado == estado);

        var total = await distribuciones.CountAsync(ct);
        var items = await distribuciones
            .OrderByDescending(d => d.CreadoEn).ThenByDescending(d => d.Id)
            .Skip((q.Pagina - 1) * q.TamanoPagina)
            .Take(q.TamanoPagina)
            .Select(d => new DistribucionResumenDto(
                d.Id, d.Codigo, d.Estado, d.Almacen.Nombre, d.FarmaciaId, d.Farmacia.Nombre,
                d.Detalles.Select(x => x.ProductoId).Distinct().Count(), d.MontoTotal, d.CreadoEn,
                d.Estado == EstadoDistribucion.Confirmada ? d.FechaEntrega
                    : d.Estado == EstadoDistribucion.Cancelada ? d.ActualizadoEn : null))
            .ToListAsync(ct);

        return BuscarProductosHandler.Paginar(items, total, q.Pagina, q.TamanoPagina);
    }
}

public sealed record ObtenerDistribucionQuery(Guid Id) : IRequest<DistribucionDto>;

public sealed class ObtenerDistribucionHandler(IAbastoDbContext db, AlcanceService alcance)
    : IRequestHandler<ObtenerDistribucionQuery, DistribucionDto>
{
    public async Task<DistribucionDto> Handle(ObtenerDistribucionQuery q, CancellationToken ct)
    {
        var d = await alcance.DistribucionesVisibles().AsNoTracking()
            .Include(x => x.Almacen).Include(x => x.Farmacia)
            .Include(x => x.Detalles).ThenInclude(x => x.Producto)
            .SingleOrDefaultAsync(x => x.Id == q.Id, ct)
            ?? throw new NoEncontradoException("La distribución solicitada no existe.");

        var nombres = await db.Usuarios.AsNoTracking()
            .Where(u => u.Id == d.RegistradaPorId || u.Id == d.ConfirmadaPorId)
            .ToDictionaryAsync(u => u.Id, u => $"{u.Nombres} {u.Apellidos}", ct);
        var productos = d.Detalles.Select(x => x.ProductoId).ToList();
        var precios = await db.Inventarios.AsNoTracking()
            .Where(i => i.FarmaciaId == d.FarmaciaId && productos.Contains(i.ProductoId))
            .ToDictionaryAsync(i => i.ProductoId, i => (decimal?)i.PrecioUnitario, ct);

        return new DistribucionDto(
            d.Id, d.Codigo, d.Estado, d.Almacen.Nombre, d.FarmaciaId, d.Farmacia.Nombre, d.MontoTotal,
            nombres[d.RegistradaPorId], d.CreadoEn,
            d.ConfirmadaPorId is { } confirmo ? nombres[confirmo] : null, CerradaEn(d),
            d.Observaciones, d.NotaCierre,
            d.Detalles
                .OrderBy(x => x.Producto.Nombre).ThenBy(x => x.Producto.Codigo)
                .ThenBy(x => x.FechaVencimiento ?? DateOnly.MaxValue).ThenBy(x => x.CodigoLote)
                .Select(x => new DistribucionLineaDto(
                    x.Id, x.ProductoId, x.Producto.Codigo, x.Producto.Nombre, x.Producto.Concentracion,
                    x.Producto.UnidadInventario, x.CodigoLote, x.FechaVencimiento, x.CantidadEnviada,
                    x.CantidadRecibida, x.PrecioUnitario, x.MontoTotal, precios.GetValueOrDefault(x.ProductoId)))
                .ToList());
    }

    private static DateTime? CerradaEn(Distribucion d) => d.Estado switch
    {
        EstadoDistribucion.Confirmada => d.FechaEntrega,
        EstadoDistribucion.Cancelada => d.ActualizadoEn,
        _ => null,
    };
}
