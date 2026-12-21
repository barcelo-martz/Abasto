using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Cuenta;

/// <param name="Correo">Solo de lectura: identifica la cuenta y no se cambia desde el perfil.</param>
public sealed record PerfilDto(
    Guid Id, string Correo, string Nombres, string Apellidos, string? Telefono, Guid? ProvinciaId,
    string? Provincia, Guid? MunicipioId, string? Municipio);

/// <summary>Los datos de la cuenta del ciudadano con la sesión abierta.</summary>
public sealed record ObtenerPerfilQuery : IRequest<PerfilDto>;

public sealed class ObtenerPerfilHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<ObtenerPerfilQuery, PerfilDto>
{
    public Task<PerfilDto> Handle(ObtenerPerfilQuery q, CancellationToken ct) =>
        db.PerfilAsync(actual.AsegurarCiudadano(), ct);
}

public sealed record ActualizarPerfilRequest(
    string Nombres, string Apellidos, string? Telefono, Guid ProvinciaId, Guid MunicipioId);

/// <summary>El ciudadano corrige sus datos. El correo no está aquí: es con lo que inicia sesión.</summary>
public sealed record ActualizarPerfilCommand(ActualizarPerfilRequest Datos) : IRequest<PerfilDto>;

public sealed partial class ActualizarPerfilValidator : AbstractValidator<ActualizarPerfilCommand>
{
    public ActualizarPerfilValidator()
    {
        RuleFor(x => x.Datos.Nombres).Must(v => !string.IsNullOrWhiteSpace(v))
            .WithMessage("Los nombres son obligatorios.").MaximumLength(100).OverridePropertyName("nombres");
        RuleFor(x => x.Datos.Apellidos).Must(v => !string.IsNullOrWhiteSpace(v))
            .WithMessage("Los apellidos son obligatorios.").MaximumLength(100).OverridePropertyName("apellidos");
        RuleFor(x => x.Datos.Telefono)
            .Must(t => t is null || t.Trim().Length == 0 || Telefono().IsMatch(t.Trim()) && t.Count(char.IsDigit) >= 8)
            .WithMessage("Escribe un teléfono de al menos 8 dígitos, o déjalo vacío.")
            .MaximumLength(30).OverridePropertyName("telefono");
        RuleFor(x => x.Datos.ProvinciaId).NotEmpty().WithMessage("Selecciona una provincia.")
            .OverridePropertyName("provinciaId");
        RuleFor(x => x.Datos.MunicipioId).NotEmpty().WithMessage("Selecciona un municipio.")
            .OverridePropertyName("municipioId");
    }

    [System.Text.RegularExpressions.GeneratedRegex(@"^\+?[\d\s\-()]+$")]
    private static partial System.Text.RegularExpressions.Regex Telefono();
}

public sealed class ActualizarPerfilHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<ActualizarPerfilCommand, PerfilDto>
{
    public async Task<PerfilDto> Handle(ActualizarPerfilCommand cmd, CancellationToken ct)
    {
        var id = actual.AsegurarCiudadano();
        var datos = cmd.Datos;
        if (!await db.Municipios.AnyAsync(m => m.Id == datos.MunicipioId && m.ProvinciaId == datos.ProvinciaId, ct))
            throw GuardadoExtensions.ErrorDeCampo("municipioId", "Ese municipio no pertenece a la provincia elegida.");

        var usuario = await db.Usuarios.SingleAsync(u => u.Id == id, ct);
        usuario.Nombres = datos.Nombres.Trim();
        usuario.Apellidos = datos.Apellidos.Trim();
        usuario.Telefono = datos.Telefono.NuloSiVacio();
        usuario.ProvinciaId = datos.ProvinciaId;
        usuario.MunicipioId = datos.MunicipioId;
        await db.SaveChangesAsync(ct);
        return await db.PerfilAsync(id, ct);
    }
}

internal static class AccesoPerfil
{
    /// <summary>El perfil del portal es de los ciudadanos; el personal lo gestiona el administrador.</summary>
    public static Guid AsegurarCiudadano(this ICurrentUser actual) =>
        actual.Rol == RolUsuario.Ciudadano && actual.Id is { } id
            ? id
            : throw new ProhibidoException("Este perfil es solo para cuentas de ciudadano.");

    public static async Task<PerfilDto> PerfilAsync(this IAbastoDbContext db, Guid id, CancellationToken ct) =>
        await db.Usuarios.AsNoTracking().Where(u => u.Id == id)
            .Select(u => new PerfilDto(
                u.Id, u.Correo, u.Nombres, u.Apellidos, u.Telefono, u.ProvinciaId,
                u.Provincia == null ? null : u.Provincia.Nombre, u.MunicipioId,
                u.Municipio == null ? null : u.Municipio.Nombre))
            .SingleOrDefaultAsync(ct)
        ?? throw new NoEncontradoException("La cuenta no existe.");
}
