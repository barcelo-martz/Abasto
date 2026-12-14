using Abasto.Application.Common.Abstractions;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Domain.Rules;

namespace Abasto.Application.Features.Existencias;

/// <summary>Lote con existencia de un producto.</summary>
public sealed record LoteDto(Guid Id, string Codigo, DateOnly? FechaVencimiento, decimal Cantidad, bool Vencido);

/// <summary>Producto del inventario de una farmacia o un almacén con sus lotes.</summary>
/// <param name="PrecioUnitario">En un almacén, costo promedio de lo que queda.</param>
public sealed record RenglonInventarioDto(
    Guid Id,
    Guid ProductoId,
    string Codigo,
    string Nombre,
    TipoProducto Tipo,
    string Categoria,
    FormaFarmaceutica? FormaFarmaceutica,
    string? Concentracion,
    string? Presentacion,
    UnidadInventario UnidadInventario,
    bool RequiereReceta,
    decimal Cantidad,
    decimal CantidadVencida,
    decimal PrecioUnitario,
    decimal MontoTotal,
    decimal? Minimo,
    decimal? Maximo,
    EstadoDisponibilidad EstadoDisponibilidad,
    NivelConfianza NivelConfianza,
    DateTime UltimaActualizacionEn,
    string? Ubicacion,
    IReadOnlyList<LoteDto> Lotes);

/// <summary>Cambio de existencia registrado en el historial.</summary>
public sealed record MovimientoDto(
    Guid Id,
    Guid InventarioId,
    string Producto,
    string? Concentracion,
    UnidadInventario UnidadInventario,
    string? Lote,
    TipoMovimiento Tipo,
    decimal Cantidad,
    decimal CantidadAnterior,
    decimal CantidadPosterior,
    decimal MontoTotal,
    string? Motivo,
    string? Distribucion,
    string Usuario,
    DateTime FechaOperacion);

/// <summary>Unidades entregadas en un día, según requieran receta o no.</summary>
public sealed record DispensacionDiaDto(DateOnly Fecha, decimal ConReceta, decimal VentaLibre);

/// <summary>Umbrales configurables con los que se interpreta una existencia.</summary>
internal sealed record UmbralesInventario(int BajoPct, int HorasVerificada, int HorasDesactualizada)
{
    public static async Task<UmbralesInventario> CargarAsync(IAbastoDbContext db, CancellationToken ct) => new(
        await db.ObtenerEnteroAsync("stock.umbralBajoPct", 20, ct),
        await db.ObtenerEnteroAsync("confianza.horasVerificada", 48, ct),
        await db.ObtenerEnteroAsync("confianza.horasDesactualizada", 168, ct));
}

internal static class ExistenciasMapeo
{
    /// <summary>El estado y la confianza se calculan al leer: ambos cambian solos con el paso del tiempo.</summary>
    public static RenglonInventarioDto ARenglon(
        this Inventario i, DateTime ahora, DateOnly hoy, UmbralesInventario umbrales)
    {
        var vencida = i.CantidadVencida(hoy);
        return new RenglonInventarioDto(
            i.Id, i.ProductoId, i.Producto.Codigo, i.Producto.Nombre, i.Producto.Tipo, i.Producto.Categoria.Nombre,
            i.Producto.FormaFarmaceutica, i.Producto.Concentracion, i.Producto.Presentacion,
            i.Producto.UnidadInventario, i.Producto.RequiereReceta,
            i.Cantidad, vencida, i.PrecioUnitario,
            Math.Round(i.Cantidad * i.PrecioUnitario, 2, MidpointRounding.AwayFromZero), i.Minimo, i.Maximo,
            ReglasInventario.CalcularDisponibilidad(i.Cantidad - vencida, i.Minimo, i.Maximo, umbrales.BajoPct),
            ReglasInventario.CalcularConfianza(
                i.UltimaActualizacionEn, ahora, umbrales.HorasVerificada, umbrales.HorasDesactualizada),
            i.UltimaActualizacionEn, i.Ubicacion,
            i.Lotes.Where(l => l.Cantidad > 0)
                .OrderBy(l => l.FechaVencimiento ?? DateOnly.MaxValue).ThenBy(l => l.Codigo)
                .Select(l => new LoteDto(l.Id, l.Codigo, l.FechaVencimiento, l.Cantidad, l.EstaVencido(hoy)))
                .ToList());
    }
}
