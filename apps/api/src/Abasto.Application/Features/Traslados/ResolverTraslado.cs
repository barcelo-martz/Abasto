using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Existencias;
using Abasto.Application.Features.Notificaciones;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Traslados;

/// <param name="Cantidad">Lo que se autoriza; si se omite, todo lo pedido.</param>
public sealed record AprobarTrasladoRequest(decimal? Cantidad = null, string? Comentario = null);

/// <summary>
/// El supervisor autoriza el traslado: sale de la farmacia de origen, primero lo que vence antes, y queda en camino
/// hasta que la solicitante lo recibe.
/// </summary>
public sealed record AprobarTrasladoCommand(Guid Id, AprobarTrasladoRequest Datos) : IRequest;

public sealed class AprobarTrasladoValidator : AbstractValidator<AprobarTrasladoCommand>
{
    public AprobarTrasladoValidator()
    {
        RuleFor(x => x.Datos.Cantidad!.Value).CantidadValida().OverridePropertyName("cantidad")
            .When(x => x.Datos.Cantidad is not null);
        RuleFor(x => x.Datos.Comentario).MaximumLength(500).OverridePropertyName("comentario");
    }
}

public sealed class AprobarTrasladoHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<AprobarTrasladoCommand>
{
    public async Task Handle(AprobarTrasladoCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.AsegurarSupervisor();
        var visibles = alcance.TrasladosVisibles();
        var traslado = await db.TrasladoAsync(cmd.Id, t => visibles.Any(v => v.Id == t.Id), ct);
        traslado.Exigir(EstadoTraslado.Solicitado);
        var detalle = traslado.Detalles.Single();
        var cantidad = cmd.Datos.Cantidad ?? detalle.CantidadSolicitada;
        if (cantidad > detalle.CantidadSolicitada)
            throw GuardadoExtensions.ErrorDeCampo("cantidad", "No se puede autorizar más de lo que se pidió.");

        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var origen = await db.Farmacias.AsNoTracking().SingleAsync(f => f.Id == traslado.FarmaciaOrigenId, ct);
        var destino = await db.Farmacias.AsNoTracking().SingleAsync(f => f.Id == traslado.FarmaciaDestinoId, ct);
        if (origen.Estado != EstadoUnidad.Activa)
            throw new ConflictoException($"{origen.Nombre} está fuera de servicio. Rechaza la solicitud.");

        var inventario = await db.Inventarios.De(Unidad.Farmacia(origen.Id)).ConDetalle()
            .SingleOrDefaultAsync(i => i.ProductoId == detalle.ProductoId, ct);
        var disponible = inventario is null ? 0 : inventario.Cantidad - inventario.CantidadVencida(hoy);
        if (inventario is null || cantidad > disponible)
            throw GuardadoExtensions.ErrorDeCampo(
                "cantidad", $"{origen.Nombre} solo tiene {disponible:0.##} disponibles.");

        // Sale primero lo que vence antes
        var pendiente = cantidad;
        foreach (var lote in inventario.Lotes
            .Where(l => l.Cantidad > 0 && !l.EstaVencido(hoy))
            .OrderBy(l => l.FechaVencimiento ?? DateOnly.MaxValue).ThenBy(l => l.Codigo))
        {
            if (pendiente == 0) break;
            var parte = Math.Min(pendiente, lote.Cantidad);
            pendiente -= parte;
            var movimiento = inventario.AplicarMovimiento(
                lote, TipoMovimiento.SalidaTraslado, parte, $"Traslado {traslado.Codigo} a {destino.Nombre}",
                usuarioId, ahora);
            movimiento.ReferenciaTipo = TipoReferenciaMovimiento.Traslado;
            movimiento.ReferenciaId = traslado.Id;
            db.MovimientosInventario.Add(movimiento);
        }
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        inventario.Confirmar(usuarioId, ahora, hoy, umbrales.BajoPct);

        detalle.CantidadAprobada = cantidad;
        traslado.Estado = EstadoTraslado.EnTransito;
        traslado.AprobadoPorId = usuarioId;
        traslado.ResueltoEn = ahora;
        traslado.ComentarioResolucion = cmd.Datos.Comentario.NuloSiVacio();
        db.AuditarTraslado("TRASLADO_APROBADO", traslado.Id, usuarioId);

        var producto = inventario.Producto.Nombre;
        await db.AFarmaciaAsync(
            destino.Id, TipoNotificacion.TrasladoResuelto, $"Traslado {traslado.Codigo} aprobado",
            $"Se autorizaron {cantidad:0.##} de {producto} desde {origen.Nombre}. Confírmalo cuando llegue.",
            nameof(Traslado), traslado.Id, ct);
        await db.AFarmaciaAsync(
            origen.Id, TipoNotificacion.TrasladoResuelto, $"Entrega el traslado {traslado.Codigo}",
            $"Se descontaron {cantidad:0.##} de {producto} de tu inventario para {destino.Nombre}.",
            nameof(Traslado), traslado.Id, ct);
        await db.GuardarAsync(EscrituraTraslado.Cambio, ct);
    }
}

public sealed record RechazarTrasladoRequest(string Comentario);

public sealed record RechazarTrasladoCommand(Guid Id, string Comentario) : IRequest;

public sealed class RechazarTrasladoValidator : AbstractValidator<RechazarTrasladoCommand>
{
    public RechazarTrasladoValidator() =>
        RuleFor(x => x.Comentario).NotEmpty().WithMessage("Explica por qué se rechaza.")
            .MaximumLength(500).OverridePropertyName("comentario");
}

public sealed class RechazarTrasladoHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<RechazarTrasladoCommand>
{
    public async Task Handle(RechazarTrasladoCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.AsegurarSupervisor();
        var visibles = alcance.TrasladosVisibles();
        var traslado = await db.TrasladoAsync(cmd.Id, t => visibles.Any(v => v.Id == t.Id), ct);
        traslado.Exigir(EstadoTraslado.Solicitado);

        traslado.Estado = EstadoTraslado.Rechazado;
        traslado.AprobadoPorId = usuarioId;
        traslado.ResueltoEn = reloj.GetUtcNow().UtcDateTime;
        traslado.ComentarioResolucion = cmd.Comentario.Trim();
        db.AuditarTraslado("TRASLADO_RECHAZADO", traslado.Id, usuarioId);
        await db.AFarmaciaAsync(
            traslado.FarmaciaDestinoId, TipoNotificacion.TrasladoResuelto, $"Traslado {traslado.Codigo} rechazado",
            traslado.ComentarioResolucion, nameof(Traslado), traslado.Id, ct);
        await db.GuardarAsync(EscrituraTraslado.Cambio, ct);
    }
}
