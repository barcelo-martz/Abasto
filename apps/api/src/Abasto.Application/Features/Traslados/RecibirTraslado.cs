using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Distribuciones;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Traslados;

public sealed record RecibirTrasladoCommand(Guid Id) : IRequest;

/// <summary>
/// La farmacia solicitante confirma que llegó: se suma a su inventario con los mismos lotes y vencimientos
/// que salieron del origen.
/// </summary>
public sealed class RecibirTrasladoHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<RecibirTrasladoCommand>
{
    public async Task Handle(RecibirTrasladoCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        var destino = await db.DestinoDelUsuarioAsync(actual, ct);
        var traslado = await db.TrasladoAsync(cmd.Id, t => t.FarmaciaDestinoId == destino.Id, ct);
        traslado.Exigir(EstadoTraslado.EnTransito);
        var detalle = traslado.Detalles.Single();

        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var salidas = await db.MovimientosInventario.AsNoTracking()
            .Where(m => m.ReferenciaTipo == TipoReferenciaMovimiento.Traslado && m.ReferenciaId == traslado.Id
                && m.Tipo == TipoMovimiento.SalidaTraslado)
            .OrderBy(m => m.FechaOperacion).ThenBy(m => m.Id)
            .Select(m => new { m.Cantidad, m.Lote!.Codigo, m.Lote.FechaVencimiento, m.PrecioUnitario })
            .ToListAsync(ct);

        var inventario = await db.Inventarios.De(Unidad.Farmacia(destino.Id)).ConDetalle()
            .SingleOrDefaultAsync(i => i.ProductoId == detalle.ProductoId, ct);
        if (inventario is null)
        {
            inventario = new Inventario
            {
                FarmaciaId = destino.Id,
                ProductoId = detalle.ProductoId,
                Producto = await db.Productos.Include(p => p.Categoria)
                    .SingleAsync(p => p.Id == detalle.ProductoId, ct),
                // Llega al precio que tenía en la farmacia de origen
                PrecioUnitario = salidas.Select(s => s.PrecioUnitario).FirstOrDefault(),
            };
            db.Inventarios.Add(inventario);
        }

        foreach (var salida in salidas)
        {
            var movimiento = inventario.AplicarMovimiento(
                db.LotePara(inventario, salida.Codigo, salida.FechaVencimiento), TipoMovimiento.EntradaTraslado,
                salida.Cantidad, $"Traslado {traslado.Codigo}", usuarioId, ahora);
            movimiento.ReferenciaTipo = TipoReferenciaMovimiento.Traslado;
            movimiento.ReferenciaId = traslado.Id;
            db.MovimientosInventario.Add(movimiento);
        }
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        inventario.Confirmar(usuarioId, ahora, hoy, umbrales.BajoPct);

        detalle.CantidadRecibida = salidas.Sum(s => s.Cantidad);
        traslado.Estado = EstadoTraslado.Recibido;
        db.AuditarTraslado("TRASLADO_RECIBIDO", traslado.Id, usuarioId);
        await db.GuardarAsync(EscrituraTraslado.Cambio, ct);
    }
}
