using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Alertas;

/// <param name="Vista">Si algún supervisor del municipio ya la marcó como vista.</param>
/// <param name="Disponible">Lo que se puede entregar ahora, sin los lotes vencidos.</param>
/// <param name="Minimo">Nulo si no tiene: entonces el aviso sale de un porcentaje del máximo.</param>
public sealed record AlertaDto(
    Guid Id, Guid FarmaciaId, string Farmacia, Guid ProductoId, string Producto, string? Concentracion,
    UnidadInventario UnidadInventario, TipoAlerta Tipo, bool Vista, decimal Disponible, decimal? Minimo,
    DateTime CreadaEn);

/// <summary>Alertas de ruptura vigentes en las farmacias del municipio del supervisor.</summary>
public sealed record ListarAlertasQuery : IRequest<IReadOnlyList<AlertaDto>>;

public sealed class ListarAlertasHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<ListarAlertasQuery, IReadOnlyList<AlertaDto>>
{
    public async Task<IReadOnlyList<AlertaDto>> Handle(ListarAlertasQuery q, CancellationToken ct)
    {
        actual.AsegurarSupervisor();
        var hoy = reloj.HoyEnCuba();

        return await (
            from a in db.AlertasTempranas.DeRuptura()
            join f in alcance.FarmaciasVisibles() on a.FarmaciaId equals f.Id
            join p in db.Productos on a.ProductoId equals p.Id
            join i in db.Inventarios
                on new { FarmaciaId = (Guid?)a.FarmaciaId, a.ProductoId } equals new { i.FarmaciaId, i.ProductoId }
            orderby a.Estado == EstadoAlerta.Reconocida, a.Tipo != TipoAlerta.Agotado, a.CreadoEn descending, a.Id
            select new AlertaDto(
                a.Id, f.Id, f.Nombre, p.Id, p.Nombre, p.Concentracion, p.UnidadInventario, a.Tipo,
                a.Estado == EstadoAlerta.Reconocida,
                i.Cantidad - i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad),
                i.Minimo, a.CreadoEn))
            .AsNoTracking().ToListAsync(ct);
    }
}

public sealed record MarcarAlertasVistasRequest(IReadOnlyList<Guid> Ids);

/// <summary>
/// Marca alertas como vistas. Siguen vigentes hasta que se reponga la existencia. Las que ya se resolvieron o no
/// son del municipio se pasan por alto.
/// </summary>
public sealed record MarcarAlertasVistasCommand(IReadOnlyList<Guid> Ids) : IRequest;

public sealed class MarcarAlertasVistasValidator : AbstractValidator<MarcarAlertasVistasCommand>
{
    public MarcarAlertasVistasValidator() =>
        RuleFor(x => x.Ids).NotEmpty().WithMessage("Elige al menos una alerta.").OverridePropertyName("ids");
}

public sealed class MarcarAlertasVistasHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<MarcarAlertasVistasCommand>
{
    public async Task Handle(MarcarAlertasVistasCommand cmd, CancellationToken ct)
    {
        actual.AsegurarSupervisor();
        var ahora = reloj.GetUtcNow().UtcDateTime;
        var farmacias = alcance.FarmaciasVisibles().Select(f => f.Id);

        // Directo en la base: si se resuelve a la vez, la condición evita volver a abrirla
        await db.AlertasTempranas
            .Where(a => cmd.Ids.Contains(a.Id) && a.Estado == EstadoAlerta.Abierta && farmacias.Contains(a.FarmaciaId))
            .ExecuteUpdateAsync(s => s
                .SetProperty(a => a.Estado, EstadoAlerta.Reconocida)
                .SetProperty(a => a.ReconocidaPorId, actual.Id)
                .SetProperty(a => a.ActualizadoEn, ahora), ct);
    }
}

internal static class AccesoAlertas
{
    public static void AsegurarSupervisor(this ICurrentUser actual)
    {
        if (actual.Rol != RolUsuario.SupervisorMunicipal || actual.MunicipioId is null)
            throw new ProhibidoException("Solo el supervisor consulta las alertas de su municipio.");
    }
}
