using Abasto.Application.Common.Abstractions;
using Abasto.Application.Features.Accounts;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Admin;

public sealed record EventoAuditoriaAdminDto(
    Guid Id, string Accion, string Entidad, DateTime CreadoEn, string? UsuarioNombre);

public sealed record DashboardAdminDto(
    int UsuariosPanel,
    int UsuariosActivos,
    int UsuariosPendientes,
    int UsuariosBloqueados,
    int FarmaciasActivas,
    int FarmaciasTotal,
    int ProductosActivos,
    IReadOnlyList<EventoAuditoriaAdminDto> AuditoriaReciente);

public sealed record OpcionUsuarioAdminDto(Guid Id, string Nombre, string? Contexto);

public sealed record OpcionesUsuarioAdminDto(
    IReadOnlyList<OpcionUsuarioAdminDto> Farmacias,
    IReadOnlyList<OpcionUsuarioAdminDto> Almacenes,
    IReadOnlyList<OpcionUsuarioAdminDto> Municipios);

public sealed record ObtenerDashboardAdminQuery : IRequest<DashboardAdminDto>;

public sealed class ObtenerDashboardAdminHandler(IAbastoDbContext db)
    : IRequestHandler<ObtenerDashboardAdminQuery, DashboardAdminDto>
{
    public async Task<DashboardAdminDto> Handle(ObtenerDashboardAdminQuery q, CancellationToken ct)
    {
        var usuariosPanel = db.Usuarios.AsNoTracking().Where(u => u.Rol != RolUsuario.Ciudadano);
        var auditoria = await (
            from log in db.AuditLogs.AsNoTracking()
            join usuario in db.Usuarios.AsNoTracking() on log.UsuarioId equals usuario.Id into autores
            from usuario in autores.DefaultIfEmpty()
            orderby log.CreadoEn descending
            select new EventoAuditoriaAdminDto(
                log.Id,
                log.Accion,
                log.Entidad,
                log.CreadoEn,
                usuario == null ? null : usuario.Nombres + " " + usuario.Apellidos))
            .Take(8)
            .ToListAsync(ct);

        return new DashboardAdminDto(
            await usuariosPanel.CountAsync(ct),
            await usuariosPanel.CountAsync(u => u.Estado == EstadoUsuario.Activo, ct),
            await usuariosPanel.CountAsync(u => u.Estado == EstadoUsuario.PendienteVerificacion, ct),
            await usuariosPanel.CountAsync(u => u.Estado == EstadoUsuario.Bloqueado, ct),
            await db.Farmacias.CountAsync(f => f.Estado == EstadoUnidad.Activa, ct),
            await db.Farmacias.CountAsync(ct),
            await db.Productos.CountAsync(p => p.Activo, ct),
            auditoria);
    }
}

public sealed record ListarUsuariosPanelQuery : IRequest<IReadOnlyList<UsuarioAdminDto>>;

public sealed class ListarUsuariosPanelHandler(IAbastoDbContext db)
    : IRequestHandler<ListarUsuariosPanelQuery, IReadOnlyList<UsuarioAdminDto>>
{
    public async Task<IReadOnlyList<UsuarioAdminDto>> Handle(ListarUsuariosPanelQuery q, CancellationToken ct) =>
        await db.Usuarios.AsNoTracking()
            .Where(u => u.Rol != RolUsuario.Ciudadano)
            .OrderBy(u => u.Apellidos)
            .ThenBy(u => u.Nombres)
            .Select(u => new UsuarioAdminDto(
                u.Id, u.Correo, u.Nombres, u.Apellidos, u.Rol, u.Estado,
                u.FarmaciaId, u.AlmacenId, u.MunicipioId,
                u.Farmacia == null ? null : u.Farmacia.Nombre,
                u.Almacen == null ? null : u.Almacen.Nombre,
                u.Municipio == null ? null : u.Municipio.Nombre,
                u.Telefono, u.CarnetIdentidad, u.ProvinciaId, u.Direccion, u.UltimoAccesoEn))
            .ToListAsync(ct);
}

public sealed record ObtenerUsuarioPanelQuery(Guid UsuarioId) : IRequest<UsuarioAdminDto?>;

public sealed class ObtenerUsuarioPanelHandler(IAbastoDbContext db)
    : IRequestHandler<ObtenerUsuarioPanelQuery, UsuarioAdminDto?>
{
    public Task<UsuarioAdminDto?> Handle(ObtenerUsuarioPanelQuery q, CancellationToken ct) =>
        db.Usuarios.AsNoTracking()
            .Where(u => u.Id == q.UsuarioId && u.Rol != RolUsuario.Ciudadano)
            .Select(u => new UsuarioAdminDto(
                u.Id, u.Correo, u.Nombres, u.Apellidos, u.Rol, u.Estado,
                u.FarmaciaId, u.AlmacenId, u.MunicipioId,
                u.Farmacia == null ? null : u.Farmacia.Nombre,
                u.Almacen == null ? null : u.Almacen.Nombre,
                u.Municipio == null ? null : u.Municipio.Nombre,
                u.Telefono, u.CarnetIdentidad, u.ProvinciaId, u.Direccion, u.UltimoAccesoEn))
            .SingleOrDefaultAsync(ct);
}

public sealed record ObtenerOpcionesUsuarioAdminQuery : IRequest<OpcionesUsuarioAdminDto>;

public sealed class ObtenerOpcionesUsuarioAdminHandler(IAbastoDbContext db)
    : IRequestHandler<ObtenerOpcionesUsuarioAdminQuery, OpcionesUsuarioAdminDto>
{
    public async Task<OpcionesUsuarioAdminDto> Handle(ObtenerOpcionesUsuarioAdminQuery q, CancellationToken ct)
    {
        var farmacias = await db.Farmacias.AsNoTracking()
            .Where(f => f.Estado == EstadoUnidad.Activa)
            .OrderBy(f => f.Nombre)
            .Select(f => new OpcionUsuarioAdminDto(f.Id, f.Nombre, f.Codigo))
            .ToListAsync(ct);
        var almacenes = await db.Almacenes.AsNoTracking()
            .Where(a => a.Estado == EstadoUnidad.Activa)
            .OrderBy(a => a.Nombre)
            .Select(a => new OpcionUsuarioAdminDto(a.Id, a.Nombre, a.Codigo))
            .ToListAsync(ct);
        var municipios = await db.Municipios.AsNoTracking()
            .OrderBy(m => m.Nombre)
            .Select(m => new OpcionUsuarioAdminDto(m.Id, m.Nombre, m.Provincia.Nombre))
            .ToListAsync(ct);

        return new OpcionesUsuarioAdminDto(farmacias, almacenes, municipios);
    }
}
