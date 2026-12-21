using System.Text.Json;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Admin;

/// <summary>Cuenta de un ciudadano tal como la ve el administrador: sin datos que no necesita para moderarla.</summary>
public sealed record CiudadanoAdminDto(
    Guid Id, string Correo, string Nombres, string Apellidos, string? Telefono, string? Provincia,
    string? Municipio, EstadoUsuario Estado, DateTime RegistradoEn, DateTime? UltimoAccesoEn);

/// <summary>Cuentas de ciudadanos, de la más reciente a la más antigua.</summary>
/// <param name="Consulta">Busca en el nombre, los apellidos y el correo.</param>
public sealed record ListarCiudadanosQuery(string? Consulta, EstadoUsuario? Estado, int Pagina, int TamanoPagina)
    : IRequest<PaginaDto<CiudadanoAdminDto>>;

public sealed class ListarCiudadanosValidator : AbstractValidator<ListarCiudadanosQuery>
{
    public ListarCiudadanosValidator()
    {
        RuleFor(q => q.Pagina).GreaterThan(0);
        RuleFor(q => q.TamanoPagina).InclusiveBetween(1, 100);
        RuleFor(q => q.Consulta).MaximumLength(100);
    }
}

public sealed class ListarCiudadanosHandler(IAbastoDbContext db)
    : IRequestHandler<ListarCiudadanosQuery, PaginaDto<CiudadanoAdminDto>>
{
    public async Task<PaginaDto<CiudadanoAdminDto>> Handle(ListarCiudadanosQuery q, CancellationToken ct)
    {
        var ciudadanos = db.Usuarios.AsNoTracking().Where(u => u.Rol == RolUsuario.Ciudadano);
        if (q.Estado is { } estado) ciudadanos = ciudadanos.Where(u => u.Estado == estado);
        if (q.Consulta.NuloSiVacio() is { } consulta)
        {
            var patron = $"%{consulta.ToLower()}%";
            ciudadanos = ciudadanos.Where(u => EF.Functions.Like(
                (u.Nombres + " " + u.Apellidos + " " + u.Correo).ToLower(), patron));
        }

        var total = await ciudadanos.CountAsync(ct);
        var items = await ciudadanos.OrderByDescending(u => u.CreadoEn).ThenBy(u => u.Id)
            .Skip((q.Pagina - 1) * q.TamanoPagina).Take(q.TamanoPagina)
            .Proyectar()
            .ToListAsync(ct);
        return BuscarProductosHandler.Paginar(items, total, q.Pagina, q.TamanoPagina);
    }
}

/// <param name="Motivo">Obligatorio al bloquear o desactivar: queda en la auditoría.</param>
public sealed record CambiarEstadoCiudadanoRequest(EstadoUsuario Estado, string? Motivo = null);

/// <summary>
/// El administrador bloquea, desbloquea, desactiva o reactiva una cuenta de ciudadano. No edita sus datos: eso lo
/// hace la propia persona desde su cuenta.
/// </summary>
public sealed record CambiarEstadoCiudadanoCommand(Guid Id, CambiarEstadoCiudadanoRequest Datos)
    : IRequest<CiudadanoAdminDto>;

public sealed class CambiarEstadoCiudadanoValidator : AbstractValidator<CambiarEstadoCiudadanoCommand>
{
    public CambiarEstadoCiudadanoValidator()
    {
        RuleFor(x => x.Datos.Estado)
            .Must(e => e is EstadoUsuario.Activo or EstadoUsuario.Bloqueado or EstadoUsuario.Inactivo)
            .WithMessage("Solo se puede activar, bloquear o desactivar una cuenta.").OverridePropertyName("estado");
        RuleFor(x => x.Datos.Motivo).NotEmpty().WithMessage("Explica el motivo: queda registrado.")
            .OverridePropertyName("motivo").When(x => x.Datos.Estado != EstadoUsuario.Activo);
        RuleFor(x => x.Datos.Motivo).MaximumLength(300).OverridePropertyName("motivo");
    }
}

public sealed class CambiarEstadoCiudadanoHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<CambiarEstadoCiudadanoCommand, CiudadanoAdminDto>
{
    public async Task<CiudadanoAdminDto> Handle(CambiarEstadoCiudadanoCommand cmd, CancellationToken ct)
    {
        var adminId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        if (actual.Rol != RolUsuario.Administrador)
            throw new ProhibidoException("Solo el administrador modera las cuentas de ciudadanos.");

        var usuario = await db.Usuarios
            .SingleOrDefaultAsync(u => u.Id == cmd.Id && u.Rol == RolUsuario.Ciudadano, ct)
            ?? throw new NoEncontradoException("La cuenta solicitada no existe.");
        var nuevo = cmd.Datos.Estado;
        if (nuevo == EstadoUsuario.Activo && usuario.Estado == EstadoUsuario.PendienteVerificacion)
            throw new ConflictoException("Esa cuenta aún no confirmó su correo: se activa sola al confirmarlo.");

        if (usuario.Estado != nuevo)
        {
            var anterior = usuario.Estado;
            usuario.Estado = nuevo;
            if (nuevo == EstadoUsuario.Activo)
            {
                usuario.IntentosFallidos = 0;
                usuario.BloqueadoHasta = null;
            }
            else
            {
                // Sin esto podría seguir usando la sesión que tiene abierta
                var ahora = reloj.GetUtcNow().UtcDateTime;
                await db.RefreshTokens.Where(t => t.UsuarioId == usuario.Id && t.RevocadoEn == null)
                    .ForEachAsync(t => t.RevocadoEn = ahora, ct);
            }

            db.AuditLogs.Add(new AuditLog
            {
                UsuarioId = adminId,
                Accion = nuevo switch
                {
                    EstadoUsuario.Bloqueado => "CIUDADANO_BLOQUEADO",
                    EstadoUsuario.Inactivo => "CIUDADANO_DESACTIVADO",
                    _ => "CIUDADANO_ACTIVADO",
                },
                Entidad = nameof(Usuario),
                EntidadId = usuario.Id,
                DatosAnteriores = JsonSerializer.Serialize(new { estado = anterior.ToString() }),
                DatosNuevos = JsonSerializer.Serialize(new { estado = nuevo.ToString(), motivo = cmd.Datos.Motivo.NuloSiVacio() }),
            });
            await db.SaveChangesAsync(ct);
        }

        return await db.Usuarios.AsNoTracking().Where(u => u.Id == usuario.Id).Proyectar().SingleAsync(ct);
    }
}

internal static class ProyeccionCiudadanos
{
    public static IQueryable<CiudadanoAdminDto> Proyectar(this IQueryable<Usuario> usuarios) =>
        usuarios.Select(u => new CiudadanoAdminDto(
            u.Id, u.Correo, u.Nombres, u.Apellidos, u.Telefono,
            u.Provincia == null ? null : u.Provincia.Nombre,
            u.Municipio == null ? null : u.Municipio.Nombre,
            u.Estado, u.CreadoEn, u.UltimoAccesoEn));
}
