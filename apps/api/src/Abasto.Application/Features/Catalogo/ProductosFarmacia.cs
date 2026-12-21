using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Enums;
using Abasto.Domain.Rules;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Catalogo;

/// <summary>Un producto que la farmacia puede entregar ahora.</summary>
/// <param name="Disponible">Lo que se puede entregar, sin los lotes vencidos.</param>
public sealed record ProductoFarmaciaDto(
    Guid ProductoId,
    string Codigo,
    string Nombre,
    string? Concentracion,
    string? Presentacion,
    string Categoria,
    TipoProducto Tipo,
    bool RequiereReceta,
    UnidadInventario UnidadInventario,
    decimal Disponible,
    EstadoDisponibilidad EstadoDisponibilidad,
    NivelConfianza NivelConfianza,
    DateTime UltimaActualizacionEn);

/// <summary>Lo que tiene una farmacia, por categoría y nombre. Lo agotado no aparece: para eso está el buscador.</summary>
public sealed record ListarProductosFarmaciaQuery(Guid FarmaciaId) : IRequest<IReadOnlyList<ProductoFarmaciaDto>>;

public sealed class ListarProductosFarmaciaHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<ListarProductosFarmaciaQuery, IReadOnlyList<ProductoFarmaciaDto>>
{
    public async Task<IReadOnlyList<ProductoFarmaciaDto>> Handle(ListarProductosFarmaciaQuery q, CancellationToken ct)
    {
        if (!await db.Farmacias.AnyAsync(f => f.Id == q.FarmaciaId, ct))
            throw new NoEncontradoException("La farmacia solicitada no existe.");

        var hoy = reloj.HoyEnCuba();
        var ahora = reloj.GetUtcNow().UtcDateTime;
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        var filas = await db.Inventarios.AsNoTracking()
            .Where(i => i.FarmaciaId == q.FarmaciaId && i.Producto.Activo)
            .Select(i => new
            {
                i.ProductoId,
                i.Producto.Codigo,
                i.Producto.Nombre,
                i.Producto.Concentracion,
                i.Producto.Presentacion,
                Categoria = i.Producto.Categoria.Nombre,
                i.Producto.Tipo,
                i.Producto.RequiereReceta,
                i.Producto.UnidadInventario,
                Disponible = i.Cantidad - i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad),
                i.Minimo,
                i.Maximo,
                i.UltimaActualizacionEn,
            })
            .ToListAsync(ct);

        return filas
            .Where(f => f.Disponible > 0)
            .OrderBy(f => f.Categoria).ThenBy(f => f.Nombre).ThenBy(f => f.Codigo)
            .Select(f => new ProductoFarmaciaDto(
                f.ProductoId, f.Codigo, f.Nombre, f.Concentracion, f.Presentacion, f.Categoria, f.Tipo,
                f.RequiereReceta, f.UnidadInventario, f.Disponible,
                ReglasInventario.CalcularDisponibilidad(f.Disponible, f.Minimo, f.Maximo, umbrales.BajoPct),
                ReglasInventario.CalcularConfianza(
                    f.UltimaActualizacionEn, ahora, umbrales.HorasVerificada, umbrales.HorasDesactualizada),
                DateTime.SpecifyKind(f.UltimaActualizacionEn, DateTimeKind.Utc)))
            .ToList();
    }
}
