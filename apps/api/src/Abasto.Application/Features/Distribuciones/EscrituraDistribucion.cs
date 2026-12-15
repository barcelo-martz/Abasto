using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Distribuciones;

internal static class EscrituraDistribucion
{
    public const string Cambio =
        "La distribución o el inventario cambió mientras guardabas. Actualiza e inténtalo de nuevo.";

    private const int MaximoCodigoLote = 50;

    /// <summary>La distribución, siempre que todavía se pueda recibir o cancelar.</summary>
    public static async Task<Distribucion> EnCaminoAsync(
        this IQueryable<Distribucion> visibles, Guid id, CancellationToken ct)
    {
        var distribucion = await visibles
            .Include(d => d.Detalles).ThenInclude(d => d.Producto).ThenInclude(p => p.Categoria)
            .SingleOrDefaultAsync(d => d.Id == id, ct)
            ?? throw new NoEncontradoException("La distribución solicitada no existe.");
        return distribucion.Estado switch
        {
            EstadoDistribucion.EnTransito => distribucion,
            EstadoDistribucion.Confirmada => throw new ConflictoException("Esa distribución ya se recibió."),
            EstadoDistribucion.Cancelada => throw new ConflictoException("Esa distribución está cancelada."),
            _ => throw new ConflictoException("Esa distribución todavía no está en camino."),
        };
    }

    /// <summary>Suma una línea al lote que le corresponde dentro del inventario.</summary>
    public static MovimientoInventario DarEntrada(
        this IAbastoDbContext db, Inventario inventario, DistribucionDetalle detalle, decimal cantidad,
        string? motivo, Guid usuarioId, DateTime ahora)
    {
        var movimiento = inventario.AplicarMovimiento(
            db.LotePara(inventario, detalle.CodigoLote, detalle.FechaVencimiento),
            TipoMovimiento.EntradaDistribucion, cantidad, motivo, usuarioId, ahora);
        movimiento.ReferenciaTipo = TipoReferenciaMovimiento.Distribucion;
        movimiento.ReferenciaId = detalle.DistribucionId;
        db.MovimientosInventario.Add(movimiento);
        return movimiento;
    }

    public static void Auditar(this IAbastoDbContext db, string accion, Guid distribucionId, Guid usuarioId) =>
        db.AuditLogs.Add(new AuditLog
        {
            UsuarioId = usuarioId,
            Accion = accion,
            Entidad = nameof(Distribucion),
            EntidadId = distribucionId,
        });

    /// <summary>
    /// El lote con ese código y vencimiento. Si la unidad ya usa el código con otra fecha, se distingue con un
    /// sufijo: mezclarlos daría por buena mercancía vencida, y rechazarlo dejaría el envío sin poder recibirse.
    /// </summary>
    internal static LoteInventario LotePara(
        this IAbastoDbContext db, Inventario inventario, string codigoLote, DateOnly? fechaVencimiento)
    {
        for (var intento = 1; ; intento++)
        {
            var sufijo = intento == 1 ? "" : $"-{intento}";
            var recorte = Math.Min(codigoLote.Length, MaximoCodigoLote - sufijo.Length);
            var codigo = codigoLote[..recorte] + sufijo;
            var lote = inventario.Lotes.SingleOrDefault(l => l.Codigo == codigo);
            if (lote is null)
            {
                lote = new LoteInventario
                {
                    InventarioId = inventario.Id,
                    Codigo = codigo,
                    FechaVencimiento = fechaVencimiento,
                };
                // Al añadirlo, EF también lo enlaza con inventario.Lotes
                db.LotesInventario.Add(lote);
                return lote;
            }
            if (lote.FechaVencimiento == fechaVencimiento) return lote;
        }
    }
}
