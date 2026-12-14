using System.Linq.Expressions;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Unidades;

/// <param name="Farmacias">Farmacias no inactivas que se abastecen de él.</param>
public sealed record AlmacenAdminDto(
    Guid Id,
    string Codigo,
    string Nombre,
    string Direccion,
    string? Telefono,
    EstadoUnidad Estado,
    Guid ProvinciaId,
    string Provincia,
    Guid? MunicipioId,
    string? Municipio,
    double? Latitud,
    double? Longitud,
    int Farmacias);

public sealed record GuardarAlmacenRequest(
    string Codigo,
    string Nombre,
    string Direccion,
    string? Telefono,
    EstadoUnidad Estado,
    Guid? MunicipioId,
    double? Latitud,
    double? Longitud) : IDatosUnidad;

public sealed record ListarAlmacenesAdminQuery : IRequest<IReadOnlyList<AlmacenAdminDto>>;

public sealed class ListarAlmacenesAdminHandler(IAbastoDbContext db)
    : IRequestHandler<ListarAlmacenesAdminQuery, IReadOnlyList<AlmacenAdminDto>>
{
    public async Task<IReadOnlyList<AlmacenAdminDto>> Handle(ListarAlmacenesAdminQuery q, CancellationToken ct) =>
        await db.Almacenes.AsNoTracking().OrderBy(a => a.Nombre).ThenBy(a => a.Codigo)
            .Select(AlmacenAdmin.Proyeccion(db)).ToListAsync(ct);
}

public sealed record ObtenerAlmacenAdminQuery(Guid AlmacenId) : IRequest<AlmacenAdminDto>;

public sealed class ObtenerAlmacenAdminHandler(IAbastoDbContext db)
    : IRequestHandler<ObtenerAlmacenAdminQuery, AlmacenAdminDto>
{
    public Task<AlmacenAdminDto> Handle(ObtenerAlmacenAdminQuery q, CancellationToken ct) =>
        AlmacenAdmin.ObtenerAsync(db, q.AlmacenId, ct);
}

/// <param name="AlmacenId">Nulo para registrar uno nuevo.</param>
public sealed record GuardarAlmacenCommand(Guid? AlmacenId, GuardarAlmacenRequest Datos)
    : IRequest<AlmacenAdminDto>, IGuardarUnidad
{
    public IDatosUnidad Unidad => Datos;
}

public sealed class GuardarAlmacenValidator : GuardarUnidadValidator<GuardarAlmacenCommand>;

public sealed class GuardarAlmacenHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<GuardarAlmacenCommand, AlmacenAdminDto>
{
    public async Task<AlmacenAdminDto> Handle(GuardarAlmacenCommand cmd, CancellationToken ct)
    {
        var datos = cmd.Datos;
        var esNuevo = cmd.AlmacenId is null;
        var almacen = cmd.AlmacenId is { } id
            ? await db.Almacenes.SingleOrDefaultAsync(a => a.Id == id, ct)
                ?? throw new NoEncontradoException(AlmacenAdmin.NoExiste)
            : new Almacen();

        var codigo = datos.CodigoNormalizado();
        if (await db.Almacenes.AnyAsync(a => a.Id != almacen.Id && a.Codigo.ToUpper() == codigo, ct))
            throw GuardadoExtensions.ErrorDeCampo("codigo", EscrituraUnidad.CodigoRepetido);
        var municipio = await db.MunicipioAsync(datos, ct);
        if (datos.Estado == EstadoUnidad.Inactiva)
        {
            var abastecidas = await db.Farmacias.CountAsync(
                f => f.AlmacenId == almacen.Id && f.Estado != EstadoUnidad.Inactiva, ct);
            if (abastecidas > 0)
                throw GuardadoExtensions.ErrorDeCampo("estado",
                    $"Todavía abastece a {abastecidas} farmacia(s). Asígnales otro almacén antes de desactivarlo.");
        }

        almacen.Codigo = codigo;
        almacen.Nombre = datos.Nombre.Trim();
        almacen.Direccion = datos.Direccion.Trim();
        almacen.Telefono = datos.Telefono.NuloSiVacio();
        almacen.Estado = datos.Estado;
        almacen.ProvinciaId = municipio.ProvinciaId;
        almacen.MunicipioId = municipio.Id;
        almacen.Ubicacion = datos.Punto();

        if (esNuevo) db.Almacenes.Add(almacen);
        db.AuditLogs.Add(new AuditLog
        {
            UsuarioId = actual.Id,
            Accion = esNuevo ? "ALMACEN_CREADO" : "ALMACEN_ACTUALIZADO",
            Entidad = nameof(Almacen),
            EntidadId = almacen.Id,
        });
        await db.GuardarAsync(EscrituraUnidad.Conflicto, ct);
        return await AlmacenAdmin.ObtenerAsync(db, almacen.Id, ct);
    }
}

internal static class AlmacenAdmin
{
    public const string NoExiste = "El almacén solicitado no existe.";

    public static Expression<Func<Almacen, AlmacenAdminDto>> Proyeccion(IAbastoDbContext db) => a =>
        new AlmacenAdminDto(
            a.Id, a.Codigo, a.Nombre, a.Direccion, a.Telefono, a.Estado,
            a.ProvinciaId, a.Provincia.Nombre, a.MunicipioId, a.Municipio == null ? null : a.Municipio.Nombre,
            a.Ubicacion == null ? null : EscrituraUnidad.Latitud(a.Ubicacion),
            a.Ubicacion == null ? null : EscrituraUnidad.Longitud(a.Ubicacion),
            db.Farmacias.Count(f => f.AlmacenId == a.Id && f.Estado != EstadoUnidad.Inactiva));

    public static async Task<AlmacenAdminDto> ObtenerAsync(IAbastoDbContext db, Guid id, CancellationToken ct) =>
        await db.Almacenes.AsNoTracking().Where(a => a.Id == id).Select(Proyeccion(db)).SingleOrDefaultAsync(ct)
        ?? throw new NoEncontradoException(NoExiste);
}
