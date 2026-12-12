using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using FluentValidation.Results;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Accounts;

public sealed record CrearUsuarioPanelRequest(
    string Correo, string ContrasenaTemporal, string Nombres, string Apellidos,
    RolUsuario Rol, Guid? FarmaciaId, Guid? AlmacenId, Guid? MunicipioId,
    string? Telefono = null, string? CarnetIdentidad = null, Guid? ProvinciaId = null,
    string? Direccion = null);

public sealed record UsuarioAdminDto(
    Guid Id, string Correo, string Nombres, string Apellidos, RolUsuario Rol, EstadoUsuario Estado,
    Guid? FarmaciaId, Guid? AlmacenId, Guid? MunicipioId,
    string? FarmaciaNombre = null, string? AlmacenNombre = null, string? MunicipioNombre = null,
    string? Telefono = null, string? CarnetIdentidad = null, Guid? ProvinciaId = null,
    string? Direccion = null, DateTime? UltimoAccesoEn = null);

public sealed record CrearUsuarioPanelCommand(
    string Correo, string ContrasenaTemporal, string Nombres, string Apellidos,
    RolUsuario Rol, Guid? FarmaciaId, Guid? AlmacenId, Guid? MunicipioId,
    string? Telefono = null, string? CarnetIdentidad = null, Guid? ProvinciaId = null,
    string? Direccion = null) : IRequest<UsuarioAdminDto>;

public sealed class CrearUsuarioPanelValidator : AbstractValidator<CrearUsuarioPanelCommand>
{
    public CrearUsuarioPanelValidator()
    {
        RuleFor(x => x.Correo).NotEmpty().EmailAddress().MaximumLength(254)
            .WithMessage("Escribe un correo válido.");
        RuleFor(x => x.ContrasenaTemporal).NotEmpty().MinimumLength(8).MaximumLength(100)
            .Matches(@"\p{L}").Matches(@"[0-9]")
            .WithMessage("La contraseña debe tener al menos 8 caracteres, con letras y números.");
        RuleFor(x => x.Nombres).NotEmpty().MaximumLength(100).WithMessage("Los nombres son obligatorios.");
        RuleFor(x => x.Apellidos).NotEmpty().MaximumLength(100).WithMessage("Los apellidos son obligatorios.");
        RuleFor(x => x.Telefono).MaximumLength(30);
        RuleFor(x => x.CarnetIdentidad).Matches(@"^\d{11}$")
            .When(x => !string.IsNullOrWhiteSpace(x.CarnetIdentidad))
            .WithMessage("El carné de identidad debe tener 11 dígitos.");
        RuleFor(x => x.Direccion).MaximumLength(250);
        RuleFor(x => x.Rol).Must(r => r != RolUsuario.Ciudadano)
            .WithMessage("Aquí solo se crean cuentas del panel.");

        RuleFor(x => x.FarmaciaId).NotNull().When(x => x.Rol == RolUsuario.PersonalFarmacia)
            .WithMessage("Indica la farmacia de esta cuenta.");
        RuleFor(x => x.FarmaciaId).Null().When(x => x.Rol != RolUsuario.PersonalFarmacia)
            .WithMessage("Solo las cuentas de farmacia llevan farmacia.");
        RuleFor(x => x.AlmacenId).NotNull().When(x => x.Rol == RolUsuario.PersonalAlmacen)
            .WithMessage("Indica el almacén de esta cuenta.");
        RuleFor(x => x.AlmacenId).Null().When(x => x.Rol != RolUsuario.PersonalAlmacen)
            .WithMessage("Solo las cuentas de almacén llevan almacén.");
        RuleFor(x => x.MunicipioId).NotNull().When(x => x.Rol == RolUsuario.SupervisorMunicipal)
            .WithMessage("Indica el municipio que supervisa.");
        RuleFor(x => x.MunicipioId).Null().When(x => x.Rol != RolUsuario.SupervisorMunicipal)
            .WithMessage("Solo los supervisores llevan municipio.");
    }
}

public sealed class CrearUsuarioPanelHandler(IAbastoDbContext db, IContrasenaHasher hasher, ICurrentUser actual)
    : IRequestHandler<CrearUsuarioPanelCommand, UsuarioAdminDto>
{
    public async Task<UsuarioAdminDto> Handle(CrearUsuarioPanelCommand cmd, CancellationToken ct)
    {
        var email = cmd.Correo.Trim().ToLowerInvariant();
        if (await db.Usuarios.AnyAsync(u => u.Correo == email, ct))
            throw new ConflictoException("Ya existe una cuenta con ese correo.");

        switch (cmd.Rol)
        {
            case RolUsuario.PersonalFarmacia:
                if (!await db.Farmacias.AnyAsync(f => f.Id == cmd.FarmaciaId, ct))
                    throw Invalido("farmaciaId", "La farmacia no existe.");
                if (await db.Usuarios.AnyAsync(
                        u => u.Rol == RolUsuario.PersonalFarmacia && u.FarmaciaId == cmd.FarmaciaId, ct))
                    throw new ConflictoException("Esa farmacia ya tiene una cuenta de personal.");
                break;
            case RolUsuario.PersonalAlmacen:
                if (!await db.Almacenes.AnyAsync(a => a.Id == cmd.AlmacenId, ct))
                    throw Invalido("almacenId", "El almacén no existe.");
                break;
            case RolUsuario.SupervisorMunicipal:
                if (!await db.Municipios.AnyAsync(m => m.Id == cmd.MunicipioId, ct))
                    throw Invalido("municipioId", "El municipio no existe.");
                break;
        }

        if (cmd.ProvinciaId is not null &&
            !await db.Provincias.AnyAsync(p => p.Id == cmd.ProvinciaId, ct))
            throw Invalido("provinciaId", "La provincia no existe.");
        if (cmd.MunicipioId is not null && cmd.ProvinciaId is not null &&
            !await db.Municipios.AnyAsync(
                m => m.Id == cmd.MunicipioId && m.ProvinciaId == cmd.ProvinciaId, ct))
            throw Invalido("municipioId", "El municipio no pertenece a la provincia indicada.");

        var usuario = new Usuario
        {
            Correo = email,
            ContrasenaHash = hasher.Hash(cmd.ContrasenaTemporal),
            Nombres = cmd.Nombres.Trim(),
            Apellidos = cmd.Apellidos.Trim(),
            Rol = cmd.Rol,
            Estado = EstadoUsuario.Activo,
            FarmaciaId = cmd.FarmaciaId,
            AlmacenId = cmd.AlmacenId,
            MunicipioId = cmd.MunicipioId,
            Telefono = NormalizarOpcional(cmd.Telefono),
            CarnetIdentidad = NormalizarOpcional(cmd.CarnetIdentidad),
            ProvinciaId = cmd.ProvinciaId,
            Direccion = NormalizarOpcional(cmd.Direccion),
        };
        db.Usuarios.Add(usuario);
        db.AuditLogs.Add(new AuditLog
        {
            UsuarioId = actual.Id,
            Accion = "USUARIO_CREADO_POR_ADMIN",
            Entidad = nameof(Usuario),
            EntidadId = usuario.Id,
        });
        await db.SaveChangesAsync(ct);

        return new UsuarioAdminDto(usuario.Id, usuario.Correo, usuario.Nombres, usuario.Apellidos,
            usuario.Rol, usuario.Estado, usuario.FarmaciaId, usuario.AlmacenId, usuario.MunicipioId,
            Telefono: usuario.Telefono, CarnetIdentidad: usuario.CarnetIdentidad,
            ProvinciaId: usuario.ProvinciaId, Direccion: usuario.Direccion,
            UltimoAccesoEn: usuario.UltimoAccesoEn);
    }

    private static string? NormalizarOpcional(string? valor) =>
        string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();

    private static ValidationException Invalido(string campo, string mensaje) =>
        new([new ValidationFailure(campo, mensaje)]);
}

public sealed record ActualizarUsuarioPanelRequest(
    string Correo, string Nombres, string Apellidos, RolUsuario Rol, EstadoUsuario Estado,
    Guid? FarmaciaId, Guid? AlmacenId, Guid? MunicipioId, string? Telefono,
    string? CarnetIdentidad, Guid? ProvinciaId, string? Direccion, string? ContrasenaTemporal);

public sealed record ActualizarUsuarioPanelCommand(
    Guid UsuarioId, string Correo, string Nombres, string Apellidos, RolUsuario Rol,
    EstadoUsuario Estado, Guid? FarmaciaId, Guid? AlmacenId, Guid? MunicipioId,
    string? Telefono, string? CarnetIdentidad, Guid? ProvinciaId, string? Direccion,
    string? ContrasenaTemporal) : IRequest<UsuarioAdminDto?>;

public sealed class ActualizarUsuarioPanelValidator : AbstractValidator<ActualizarUsuarioPanelCommand>
{
    public ActualizarUsuarioPanelValidator()
    {
        RuleFor(x => x.UsuarioId).NotEmpty();
        RuleFor(x => x.Correo).NotEmpty().EmailAddress().MaximumLength(254)
            .WithMessage("Escribe un correo válido.");
        RuleFor(x => x.Nombres).NotEmpty().MaximumLength(100)
            .WithMessage("Los nombres son obligatorios.");
        RuleFor(x => x.Apellidos).NotEmpty().MaximumLength(100)
            .WithMessage("Los apellidos son obligatorios.");
        RuleFor(x => x.Telefono).MaximumLength(30);
        RuleFor(x => x.CarnetIdentidad).Matches(@"^\d{11}$")
            .When(x => !string.IsNullOrWhiteSpace(x.CarnetIdentidad))
            .WithMessage("El carné de identidad debe tener 11 dígitos.");
        RuleFor(x => x.Direccion).MaximumLength(250);
        RuleFor(x => x.ContrasenaTemporal).MinimumLength(8).MaximumLength(100)
            .Matches(@"\p{L}").Matches(@"[0-9]")
            .When(x => !string.IsNullOrWhiteSpace(x.ContrasenaTemporal))
            .WithMessage("La contraseña debe tener al menos 8 caracteres, con letras y números.");
        RuleFor(x => x.Rol).Must(r => r != RolUsuario.Ciudadano)
            .WithMessage("Aquí solo se actualizan cuentas del panel.");
        RuleFor(x => x.FarmaciaId).NotNull().When(x => x.Rol == RolUsuario.PersonalFarmacia)
            .WithMessage("Indica la farmacia de esta cuenta.");
        RuleFor(x => x.FarmaciaId).Null().When(x => x.Rol != RolUsuario.PersonalFarmacia)
            .WithMessage("Solo las cuentas de farmacia llevan farmacia.");
        RuleFor(x => x.AlmacenId).NotNull().When(x => x.Rol == RolUsuario.PersonalAlmacen)
            .WithMessage("Indica el almacén de esta cuenta.");
        RuleFor(x => x.AlmacenId).Null().When(x => x.Rol != RolUsuario.PersonalAlmacen)
            .WithMessage("Solo las cuentas de almacén llevan almacén.");
        RuleFor(x => x.MunicipioId).NotNull().When(x => x.Rol == RolUsuario.SupervisorMunicipal)
            .WithMessage("Indica el municipio que supervisa.");
        RuleFor(x => x.MunicipioId).Null().When(x => x.Rol != RolUsuario.SupervisorMunicipal)
            .WithMessage("Solo los supervisores llevan municipio.");
    }
}

public sealed class ActualizarUsuarioPanelHandler(
    IAbastoDbContext db, IContrasenaHasher hasher, ICurrentUser actual)
    : IRequestHandler<ActualizarUsuarioPanelCommand, UsuarioAdminDto?>
{
    public async Task<UsuarioAdminDto?> Handle(ActualizarUsuarioPanelCommand cmd, CancellationToken ct)
    {
        var usuario = await db.Usuarios.SingleOrDefaultAsync(
            u => u.Id == cmd.UsuarioId && u.Rol != RolUsuario.Ciudadano, ct);
        if (usuario is null)
            return null;

        var email = cmd.Correo.Trim().ToLowerInvariant();
        if (await db.Usuarios.AnyAsync(u => u.Id != usuario.Id && u.Correo == email, ct))
            throw new ConflictoException("Ya existe una cuenta con ese correo.");

        switch (cmd.Rol)
        {
            case RolUsuario.PersonalFarmacia:
                if (!await db.Farmacias.AnyAsync(f => f.Id == cmd.FarmaciaId, ct))
                    throw Invalido("farmaciaId", "La farmacia no existe.");
                if (await db.Usuarios.AnyAsync(
                    u => u.Id != usuario.Id && u.Rol == RolUsuario.PersonalFarmacia &&
                         u.FarmaciaId == cmd.FarmaciaId, ct))
                    throw new ConflictoException("Esa farmacia ya tiene una cuenta de personal.");
                break;
            case RolUsuario.PersonalAlmacen:
                if (!await db.Almacenes.AnyAsync(a => a.Id == cmd.AlmacenId, ct))
                    throw Invalido("almacenId", "El almacén no existe.");
                break;
            case RolUsuario.SupervisorMunicipal:
                if (!await db.Municipios.AnyAsync(m => m.Id == cmd.MunicipioId, ct))
                    throw Invalido("municipioId", "El municipio no existe.");
                break;
        }

        if (cmd.ProvinciaId is not null &&
            !await db.Provincias.AnyAsync(p => p.Id == cmd.ProvinciaId, ct))
            throw Invalido("provinciaId", "La provincia no existe.");
        if (cmd.MunicipioId is not null && cmd.ProvinciaId is not null &&
            !await db.Municipios.AnyAsync(
                m => m.Id == cmd.MunicipioId && m.ProvinciaId == cmd.ProvinciaId, ct))
            throw Invalido("municipioId", "El municipio no pertenece a la provincia indicada.");

        usuario.Correo = email;
        usuario.Nombres = cmd.Nombres.Trim();
        usuario.Apellidos = cmd.Apellidos.Trim();
        usuario.Rol = cmd.Rol;
        usuario.Estado = cmd.Estado;
        usuario.FarmaciaId = cmd.FarmaciaId;
        usuario.AlmacenId = cmd.AlmacenId;
        usuario.MunicipioId = cmd.MunicipioId;
        usuario.ProvinciaId = cmd.ProvinciaId;
        usuario.Telefono = NormalizarOpcional(cmd.Telefono);
        usuario.CarnetIdentidad = NormalizarOpcional(cmd.CarnetIdentidad);
        usuario.Direccion = NormalizarOpcional(cmd.Direccion);

        if (!string.IsNullOrWhiteSpace(cmd.ContrasenaTemporal))
            usuario.ContrasenaHash = hasher.Hash(cmd.ContrasenaTemporal);

        db.AuditLogs.Add(new AuditLog
        {
            UsuarioId = actual.Id,
            Accion = "USUARIO_ACTUALIZADO_POR_ADMIN",
            Entidad = nameof(Usuario),
            EntidadId = usuario.Id,
        });
        await db.SaveChangesAsync(ct);

        return await db.Usuarios.AsNoTracking()
            .Where(u => u.Id == usuario.Id)
            .Select(u => new UsuarioAdminDto(
                u.Id, u.Correo, u.Nombres, u.Apellidos, u.Rol, u.Estado,
                u.FarmaciaId, u.AlmacenId, u.MunicipioId,
                u.Farmacia == null ? null : u.Farmacia.Nombre,
                u.Almacen == null ? null : u.Almacen.Nombre,
                u.Municipio == null ? null : u.Municipio.Nombre,
                u.Telefono, u.CarnetIdentidad, u.ProvinciaId, u.Direccion, u.UltimoAccesoEn))
            .SingleAsync(ct);
    }

    private static string? NormalizarOpcional(string? valor) =>
        string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();

    private static ValidationException Invalido(string campo, string mensaje) =>
        new([new ValidationFailure(campo, mensaje)]);
}

public sealed record EliminarUsuarioPanelCommand(Guid UsuarioId) : IRequest<bool>;

public sealed class EliminarUsuarioPanelHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<EliminarUsuarioPanelCommand, bool>
{
    public async Task<bool> Handle(EliminarUsuarioPanelCommand command, CancellationToken ct)
    {
        var usuario = await db.Usuarios.SingleOrDefaultAsync(
            u => u.Id == command.UsuarioId && u.Rol != RolUsuario.Ciudadano, ct);
        if (usuario is null)
            return false;
        if (actual.Id == usuario.Id)
            throw new ConflictoException("No puedes eliminar tu propia cuenta.");

        usuario.Estado = EstadoUsuario.Inactivo;
        var ahora = DateTime.UtcNow;
        var sesionesActivas = await db.RefreshTokens
            .Where(token => token.UsuarioId == usuario.Id && token.RevocadoEn == null)
            .ToListAsync(ct);
        foreach (var sesion in sesionesActivas)
            sesion.RevocadoEn = ahora;

        db.AuditLogs.Add(new AuditLog
        {
            UsuarioId = actual.Id,
            Accion = "USUARIO_ELIMINADO_POR_ADMIN",
            Entidad = nameof(Usuario),
            EntidadId = usuario.Id,
        });
        await db.SaveChangesAsync(ct);
        return true;
    }
}
