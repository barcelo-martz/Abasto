using System.Text.Json;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Entities;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Supervision;

/// <param name="Minimo">Desde esa cantidad hacia abajo hay poca existencia. Nulo si no tiene.</param>
/// <param name="Maximo">Lo que la farmacia debe llegar a tener. Nulo si no tiene.</param>
public sealed record AjustarLimitesRequest(decimal? Minimo, decimal? Maximo);

/// <summary>Cambia las asignaciones de un producto en una farmacia. No renueva la fecha del dato: no confirma la existencia.</summary>
public sealed record AjustarLimitesCommand(Guid FarmaciaId, Guid ProductoId, AjustarLimitesRequest Datos)
    : IRequest<ExistenciaMunicipalDto>;

public sealed class AjustarLimitesValidator : AbstractValidator<AjustarLimitesCommand>
{
    public AjustarLimitesValidator()
    {
        RuleFor(x => x.Datos.Minimo)
            .GreaterThan(0).WithMessage("El mínimo debe ser mayor que cero. Déjalo vacío si no tiene.")
            .PrecisionScale(14, 2, true).WithMessage("El mínimo admite hasta dos decimales.")
            .OverridePropertyName("minimo");
        RuleFor(x => x.Datos.Maximo).Cascade(CascadeMode.Stop)
            .GreaterThan(0).WithMessage("El máximo debe ser mayor que cero. Déjalo vacío si no tiene.")
            .PrecisionScale(14, 2, true).WithMessage("El máximo admite hasta dos decimales.")
            .Must((x, maximo) => maximo is null || x.Datos.Minimo is null || maximo > x.Datos.Minimo)
            .WithMessage("El máximo debe ser mayor que el mínimo.")
            .OverridePropertyName("maximo");
    }
}

public sealed class AjustarLimitesHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<AjustarLimitesCommand, ExistenciaMunicipalDto>
{
    public async Task<ExistenciaMunicipalDto> Handle(AjustarLimitesCommand cmd, CancellationToken ct)
    {
        await alcance.AsegurarAsync(AccionFarmacia.AjustarLimites, cmd.FarmaciaId, ct);

        var inventario = await db.Inventarios.De(Unidad.Farmacia(cmd.FarmaciaId)).Include(i => i.Lotes)
            .SingleOrDefaultAsync(i => i.ProductoId == cmd.ProductoId, ct)
            ?? throw new NoEncontradoException("Ese producto no está en el inventario de la farmacia.");

        var hoy = reloj.HoyEnCuba();
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        var nuevos = cmd.Datos;
        if (inventario.Minimo != nuevos.Minimo || inventario.Maximo != nuevos.Maximo)
        {
            db.AuditLogs.Add(new AuditLog
            {
                UsuarioId = actual.Id,
                Accion = "INVENTARIO_LIMITES",
                Entidad = nameof(Inventario),
                EntidadId = inventario.Id,
                DatosAnteriores = JsonSerializer.Serialize(
                    new AjustarLimitesRequest(inventario.Minimo, inventario.Maximo)),
                DatosNuevos = JsonSerializer.Serialize(nuevos),
            });
            inventario.AjustarLimites(nuevos.Minimo, nuevos.Maximo, hoy, umbrales.BajoPct);
            await db.GuardarInventarioAsync(ct);
        }

        return ExistenciaMunicipalDto.Calcular(
            cmd.FarmaciaId, cmd.ProductoId, inventario.Cantidad, inventario.CantidadVencida(hoy),
            inventario.Minimo, inventario.Maximo, inventario.UltimaActualizacionEn,
            reloj.GetUtcNow().UtcDateTime, umbrales);
    }
}
