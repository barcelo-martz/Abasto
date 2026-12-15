using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Notificaciones;

/// <param name="ReferenciaTipo">Qué registro la provocó, por ejemplo «Traslado», para abrirlo desde el aviso.</param>
public sealed record NotificacionDto(
    Guid Id, TipoNotificacion Tipo, string Titulo, string Mensaje, string? ReferenciaTipo, Guid? ReferenciaId,
    bool Leida, DateTime CreadaEn);

/// <param name="SinLeer">Todas las que faltan por leer, aunque no vengan en la lista.</param>
public sealed record NotificacionesDto(int SinLeer, IReadOnlyList<NotificacionDto> Items);

/// <summary>Las notificaciones más recientes de quien consulta.</summary>
public sealed record ListarNotificacionesQuery : IRequest<NotificacionesDto>;

public sealed class ListarNotificacionesHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<ListarNotificacionesQuery, NotificacionesDto>
{
    private const int Maximo = 30;

    public async Task<NotificacionesDto> Handle(ListarNotificacionesQuery q, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        var suyas = db.Notificaciones.AsNoTracking().Where(n => n.UsuarioId == usuarioId);

        var sinLeer = await suyas.CountAsync(n => !n.Leida, ct);
        var items = await suyas.OrderByDescending(n => n.CreadoEn).ThenByDescending(n => n.Id).Take(Maximo)
            .Select(n => new NotificacionDto(
                n.Id, n.Tipo, n.Titulo, n.Mensaje, n.ReferenciaTipo, n.ReferenciaId, n.Leida, n.CreadoEn))
            .ToListAsync(ct);
        return new NotificacionesDto(sinLeer, items);
    }
}

/// <param name="Ids">Las que se leyeron; nulo para marcarlas todas.</param>
public sealed record MarcarNotificacionesLeidasRequest(IReadOnlyList<Guid>? Ids = null);

public sealed record MarcarNotificacionesLeidasCommand(IReadOnlyList<Guid>? Ids) : IRequest;

public sealed class MarcarNotificacionesLeidasHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<MarcarNotificacionesLeidasCommand>
{
    public async Task Handle(MarcarNotificacionesLeidasCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        var ahora = reloj.GetUtcNow().UtcDateTime;
        var pendientes = db.Notificaciones.Where(n => n.UsuarioId == usuarioId && !n.Leida);
        if (cmd.Ids is { } ids) pendientes = pendientes.Where(n => ids.Contains(n.Id));

        await pendientes.ExecuteUpdateAsync(s => s
            .SetProperty(n => n.Leida, true)
            .SetProperty(n => n.LeidaEn, ahora)
            .SetProperty(n => n.ActualizadoEn, ahora), ct);
    }
}

/// <summary>
/// Deja avisos para los usuarios activos de una farmacia o para los supervisores de un municipio.
/// No guarda: se guardan junto con el cambio que los provoca.
/// </summary>
public static class Notificador
{
    public static Task AFarmaciaAsync(
        this IAbastoDbContext db, Guid farmaciaId, TipoNotificacion tipo, string titulo, string mensaje,
        string referenciaTipo, Guid referenciaId, CancellationToken ct) =>
        db.NotificarAsync(
            db.Usuarios.Where(u => u.Rol == RolUsuario.PersonalFarmacia && u.FarmaciaId == farmaciaId),
            tipo, titulo, mensaje, referenciaTipo, referenciaId, ct);

    public static Task ASupervisoresAsync(
        this IAbastoDbContext db, Guid municipioId, TipoNotificacion tipo, string titulo, string mensaje,
        string referenciaTipo, Guid referenciaId, CancellationToken ct) =>
        db.NotificarAsync(
            db.Usuarios.Where(u => u.Rol == RolUsuario.SupervisorMunicipal && u.MunicipioId == municipioId),
            tipo, titulo, mensaje, referenciaTipo, referenciaId, ct);

    private static async Task NotificarAsync(
        this IAbastoDbContext db, IQueryable<Usuario> usuarios, TipoNotificacion tipo, string titulo,
        string mensaje, string referenciaTipo, Guid referenciaId, CancellationToken ct)
    {
        var ids = await usuarios.Where(u => u.Estado == EstadoUsuario.Activo).Select(u => u.Id).ToListAsync(ct);
        db.Notificaciones.AddRange(ids.Select(id => new Notificacion
        {
            UsuarioId = id,
            Tipo = tipo,
            Titulo = titulo,
            Mensaje = mensaje,
            ReferenciaTipo = referenciaTipo,
            ReferenciaId = referenciaId,
        }));
    }
}
