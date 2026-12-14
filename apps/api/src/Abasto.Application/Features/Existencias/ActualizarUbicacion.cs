using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Existencias;

public sealed record ActualizarUbicacionRequest(string? Ubicacion);

/// <summary>Cambia dónde se guarda el producto. No renueva la fecha del dato: no confirma la existencia.</summary>
public sealed record ActualizarUbicacionCommand(Unidad Unidad, Guid InventarioId, string? Ubicacion)
    : IRequest<RenglonInventarioDto>;

public sealed class ActualizarUbicacionValidator : AbstractValidator<ActualizarUbicacionCommand>
{
    public ActualizarUbicacionValidator() =>
        RuleFor(x => x.Ubicacion).MaximumLength(120)
            .WithMessage("La ubicación no puede superar 120 caracteres.");
}

public sealed class ActualizarUbicacionHandler(IAbastoDbContext db, AlcanceService alcance, TimeProvider reloj)
    : IRequestHandler<ActualizarUbicacionCommand, RenglonInventarioDto>
{
    public async Task<RenglonInventarioDto> Handle(ActualizarUbicacionCommand cmd, CancellationToken ct)
    {
        await alcance.AsegurarInventarioAsync(cmd.Unidad, modificar: true, ct);

        var inventario = await db.Inventarios.De(cmd.Unidad).ConDetalle()
            .SingleOrDefaultAsync(i => i.Id == cmd.InventarioId, ct)
            ?? throw new NoEncontradoException("Ese producto no está en el inventario.");

        inventario.Ubicacion = string.IsNullOrWhiteSpace(cmd.Ubicacion) ? null : cmd.Ubicacion.Trim();
        await db.GuardarInventarioAsync(ct);

        return inventario.ARenglon(
            reloj.GetUtcNow().UtcDateTime, reloj.HoyEnCuba(), await UmbralesInventario.CargarAsync(db, ct));
    }
}
