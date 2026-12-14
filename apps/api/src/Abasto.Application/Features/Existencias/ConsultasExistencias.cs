using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Existencias;

/// <summary>Inventario completo de una farmacia o un almacén. Sin paginar: el panel lo necesita entero para filtrar y contar.</summary>
public sealed record ListarExistenciasQuery(Unidad Unidad) : IRequest<IReadOnlyList<RenglonInventarioDto>>;

public sealed class ListarExistenciasHandler(IAbastoDbContext db, AlcanceService alcance, TimeProvider reloj)
    : IRequestHandler<ListarExistenciasQuery, IReadOnlyList<RenglonInventarioDto>>
{
    public async Task<IReadOnlyList<RenglonInventarioDto>> Handle(ListarExistenciasQuery q, CancellationToken ct)
    {
        await alcance.AsegurarInventarioAsync(q.Unidad, modificar: false, ct);

        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        var inventarios = await db.Inventarios.AsNoTracking().De(q.Unidad)
            .Include(i => i.Producto).ThenInclude(p => p.Categoria)
            .Include(i => i.Lotes.Where(l => l.Cantidad > 0))
            .OrderBy(i => i.Producto.Nombre).ThenBy(i => i.Producto.Codigo)
            .ToListAsync(ct);

        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        return inventarios.Select(i => i.ARenglon(ahora, hoy, umbrales)).ToList();
    }
}

public sealed record ListarMovimientosQuery(
    Unidad Unidad, Guid? InventarioId, TipoMovimiento? Tipo, int Pagina, int TamanoPagina)
    : IRequest<PaginaDto<MovimientoDto>>;

public sealed class ListarMovimientosQueryValidator : AbstractValidator<ListarMovimientosQuery>
{
    public ListarMovimientosQueryValidator()
    {
        RuleFor(q => q.Pagina).GreaterThan(0);
        RuleFor(q => q.TamanoPagina).InclusiveBetween(1, 100);
    }
}

public sealed class ListarMovimientosHandler(IAbastoDbContext db, AlcanceService alcance)
    : IRequestHandler<ListarMovimientosQuery, PaginaDto<MovimientoDto>>
{
    public async Task<PaginaDto<MovimientoDto>> Handle(ListarMovimientosQuery q, CancellationToken ct)
    {
        await alcance.AsegurarInventarioAsync(q.Unidad, modificar: false, ct);

        var movimientos = db.MovimientosInventario.AsNoTracking();
        movimientos = q.Unidad.EsAlmacen
            ? movimientos.Where(m => m.Inventario.AlmacenId == q.Unidad.Id)
            : movimientos.Where(m => m.Inventario.FarmaciaId == q.Unidad.Id);
        if (q.InventarioId is { } inventarioId)
            movimientos = movimientos.Where(m => m.InventarioId == inventarioId);
        if (q.Tipo is { } tipo)
            movimientos = movimientos.Where(m => m.Tipo == tipo);

        var total = await movimientos.CountAsync(ct);
        var items = await movimientos
            .OrderByDescending(m => m.FechaOperacion).ThenByDescending(m => m.Id)
            .Skip((q.Pagina - 1) * q.TamanoPagina)
            .Take(q.TamanoPagina)
            .Select(m => new MovimientoDto(
                m.Id, m.InventarioId, m.Inventario.Producto.Nombre, m.Inventario.Producto.Concentracion,
                m.Inventario.Producto.UnidadInventario, m.Lote == null ? null : m.Lote.Codigo, m.Tipo,
                m.Cantidad, m.CantidadAnterior, m.CantidadPosterior, m.MontoTotal, m.Motivo,
                m.ReferenciaTipo == TipoReferenciaMovimiento.Distribucion
                    ? db.Distribuciones.Where(d => d.Id == m.ReferenciaId).Select(d => d.Codigo).FirstOrDefault()
                    : null,
                db.Usuarios.Where(u => u.Id == m.UsuarioId).Select(u => u.Nombres + " " + u.Apellidos).First(),
                m.FechaOperacion))
            .ToListAsync(ct);

        return BuscarProductosHandler.Paginar(items, total, q.Pagina, q.TamanoPagina);
    }
}

/// <summary>Unidades dispensadas por día en los últimos siete días, incluidos los días sin entregas.</summary>
public sealed record ObtenerDispensacionSemanalQuery(Guid FarmaciaId)
    : IRequest<IReadOnlyList<DispensacionDiaDto>>;

public sealed class ObtenerDispensacionSemanalHandler(
    IAbastoDbContext db, AlcanceService alcance, TimeProvider reloj)
    : IRequestHandler<ObtenerDispensacionSemanalQuery, IReadOnlyList<DispensacionDiaDto>>
{
    private const int Dias = 7;

    public async Task<IReadOnlyList<DispensacionDiaDto>> Handle(
        ObtenerDispensacionSemanalQuery q, CancellationToken ct)
    {
        await alcance.AsegurarAsync(AccionFarmacia.Ver, q.FarmaciaId, ct);

        var primero = reloj.HoyEnCuba().AddDays(1 - Dias);
        var desde = primero.InicioEnUtc();
        var salidas = await db.MovimientosInventario.AsNoTracking()
            .Where(m => m.Inventario.FarmaciaId == q.FarmaciaId
                && m.Tipo == TipoMovimiento.SalidaDispensacion && m.FechaOperacion >= desde)
            .Select(m => new { m.FechaOperacion, m.Cantidad, m.Inventario.Producto.RequiereReceta })
            .ToListAsync(ct);

        var porDia = salidas.ToLookup(s => s.FechaOperacion.AFechaCuba());
        return Enumerable.Range(0, Dias).Select(primero.AddDays)
            .Select(dia => new DispensacionDiaDto(
                dia,
                porDia[dia].Where(s => s.RequiereReceta).Sum(s => s.Cantidad),
                porDia[dia].Where(s => !s.RequiereReceta).Sum(s => s.Cantidad)))
            .ToList();
    }
}
