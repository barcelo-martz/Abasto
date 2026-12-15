using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Notificaciones;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Traslados;

/// <param name="IdCliente">Identificador que genera el cliente: reenviar la misma solicitud no la duplica.</param>
public sealed record SolicitarTrasladoRequest(
    Guid IdCliente, Guid FarmaciaOrigenId, Guid ProductoId, decimal Cantidad, string Motivo);

/// <summary>La farmacia pide un producto a otra de su municipio. Queda a la espera del supervisor.</summary>
public sealed record SolicitarTrasladoCommand(SolicitarTrasladoRequest Datos) : IRequest<Guid>;

public sealed class SolicitarTrasladoValidator : AbstractValidator<SolicitarTrasladoCommand>
{
    public SolicitarTrasladoValidator()
    {
        RuleFor(x => x.Datos.IdCliente).NotEmpty().OverridePropertyName("idCliente");
        RuleFor(x => x.Datos.ProductoId).NotEmpty().WithMessage("Elige un producto.")
            .OverridePropertyName("productoId");
        RuleFor(x => x.Datos.FarmaciaOrigenId).NotEmpty().WithMessage("Elige la farmacia que lo cede.")
            .OverridePropertyName("farmaciaOrigenId");
        RuleFor(x => x.Datos.Cantidad).CantidadValida().OverridePropertyName("cantidad");
        RuleFor(x => x.Datos.Motivo).NotEmpty().WithMessage("Explica para qué lo necesitas.")
            .MaximumLength(300).OverridePropertyName("motivo");
    }
}

public sealed class SolicitarTrasladoHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<SolicitarTrasladoCommand, Guid>
{
    public async Task<Guid> Handle(SolicitarTrasladoCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        var destino = await db.DestinoDelUsuarioAsync(actual, ct);
        var datos = cmd.Datos;

        var previo = await db.Traslados.AsNoTracking().Where(t => t.Id == datos.IdCliente)
            .Select(t => new { t.FarmaciaDestinoId }).SingleOrDefaultAsync(ct);
        if (previo is not null)
            return previo.FarmaciaDestinoId == destino.Id
                ? datos.IdCliente
                : throw new ConflictoException("Ese identificador de operación ya se usó.");

        var origen = await db.Farmacias.AsNoTracking()
            .SingleOrDefaultAsync(f => f.Id == datos.FarmaciaOrigenId && f.MunicipioId == destino.MunicipioId, ct);
        if (origen is null || origen.Id == destino.Id)
            throw GuardadoExtensions.ErrorDeCampo("farmaciaOrigenId", "Elige otra farmacia de tu municipio.");
        if (origen.Estado != EstadoUnidad.Activa)
            throw GuardadoExtensions.ErrorDeCampo("farmaciaOrigenId", "Esa farmacia está fuera de servicio.");

        var producto = await db.Productos.AsNoTracking()
            .SingleOrDefaultAsync(p => p.Id == datos.ProductoId && p.Activo, ct)
            ?? throw GuardadoExtensions.ErrorDeCampo("productoId", "Ese producto no está en el catálogo.");
        var disponible = await db.DisponibleAsync(origen.Id, producto.Id, reloj.HoyEnCuba(), ct);
        if (datos.Cantidad > disponible)
            throw GuardadoExtensions.ErrorDeCampo(
                "cantidad", $"{origen.Nombre} solo tiene {disponible:0.##} disponibles.");

        var abierto = await db.Traslados.AsNoTracking()
            .Where(t => t.FarmaciaDestinoId == destino.Id
                && (t.Estado == EstadoTraslado.Solicitado || t.Estado == EstadoTraslado.EnTransito)
                && t.Detalles.Any(d => d.ProductoId == producto.Id))
            .Select(t => t.Codigo).FirstOrDefaultAsync(ct);
        if (abierto is not null)
            throw new ConflictoException($"Ya tienes abierto el traslado {abierto} de ese producto.");

        var traslado = new Traslado
        {
            Id = datos.IdCliente,
            FarmaciaOrigenId = origen.Id,
            FarmaciaDestinoId = destino.Id,
            Estado = EstadoTraslado.Solicitado,
            Motivo = datos.Motivo.Trim(),
            SolicitadoPorId = usuarioId,
            Detalles = [new TrasladoDetalle { ProductoId = producto.Id, CantidadSolicitada = datos.Cantidad }],
        };
        db.Traslados.Add(traslado);
        db.AuditarTraslado("TRASLADO_SOLICITADO", traslado.Id, usuarioId);
        await db.ASupervisoresAsync(
            destino.MunicipioId, TipoNotificacion.TrasladoSolicitado, "Traslado por resolver",
            $"{destino.Nombre} pide {datos.Cantidad:0.##} de {producto.Nombre} a {origen.Nombre}.",
            nameof(Traslado), traslado.Id, ct);
        await db.GuardarAsync(EscrituraTraslado.Cambio, ct);
        return traslado.Id;
    }
}

public sealed record CancelarTrasladoCommand(Guid Id) : IRequest;

/// <summary>La farmacia retira su solicitud mientras nadie la ha respondido.</summary>
public sealed class CancelarTrasladoHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<CancelarTrasladoCommand>
{
    public async Task Handle(CancelarTrasladoCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        var destino = await db.DestinoDelUsuarioAsync(actual, ct);
        var traslado = await db.TrasladoAsync(cmd.Id, t => t.FarmaciaDestinoId == destino.Id, ct);
        traslado.Exigir(EstadoTraslado.Solicitado);

        traslado.Estado = EstadoTraslado.Cancelado;
        traslado.ResueltoEn = reloj.GetUtcNow().UtcDateTime;
        db.AuditarTraslado("TRASLADO_CANCELADO", traslado.Id, usuarioId);
        await db.GuardarAsync(EscrituraTraslado.Cambio, ct);
    }
}
