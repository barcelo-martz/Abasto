using System.Linq.Expressions;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Unidades;

public sealed record FarmaciaAdminDto(
    Guid Id,
    string Codigo,
    string Nombre,
    string Direccion,
    string? Telefono,
    EstadoUnidad Estado,
    Guid ProvinciaId,
    string Provincia,
    Guid MunicipioId,
    string Municipio,
    double Latitud,
    double Longitud,
    TipoPropiedadFarmacia TipoPropiedad,
    Guid? AlmacenId,
    string? Almacen,
    bool TieneConexionFija,
    IReadOnlyList<HorarioFarmaciaDto> Horarios);

/// <param name="Horarios">Vacío si todavía no se publica el horario.</param>
public sealed record GuardarFarmaciaRequest(
    string Codigo,
    string Nombre,
    string Direccion,
    string? Telefono,
    EstadoUnidad Estado,
    Guid? MunicipioId,
    double? Latitud,
    double? Longitud,
    TipoPropiedadFarmacia TipoPropiedad,
    Guid? AlmacenId,
    bool TieneConexionFija,
    IReadOnlyList<HorarioFarmaciaDto>? Horarios) : IDatosUnidad;

public sealed record ListarFarmaciasAdminQuery : IRequest<IReadOnlyList<FarmaciaAdminDto>>;

public sealed class ListarFarmaciasAdminHandler(IAbastoDbContext db)
    : IRequestHandler<ListarFarmaciasAdminQuery, IReadOnlyList<FarmaciaAdminDto>>
{
    public async Task<IReadOnlyList<FarmaciaAdminDto>> Handle(ListarFarmaciasAdminQuery q, CancellationToken ct) =>
        await db.Farmacias.AsNoTracking().OrderBy(f => f.Nombre).ThenBy(f => f.Codigo)
            .Select(FarmaciaAdmin.Proyeccion).ToListAsync(ct);
}

public sealed record ObtenerFarmaciaAdminQuery(Guid FarmaciaId) : IRequest<FarmaciaAdminDto>;

public sealed class ObtenerFarmaciaAdminHandler(IAbastoDbContext db)
    : IRequestHandler<ObtenerFarmaciaAdminQuery, FarmaciaAdminDto>
{
    public Task<FarmaciaAdminDto> Handle(ObtenerFarmaciaAdminQuery q, CancellationToken ct) =>
        FarmaciaAdmin.ObtenerAsync(db, q.FarmaciaId, ct);
}

/// <param name="FarmaciaId">Nulo para registrar una nueva.</param>
public sealed record GuardarFarmaciaCommand(Guid? FarmaciaId, GuardarFarmaciaRequest Datos)
    : IRequest<FarmaciaAdminDto>, IGuardarUnidad
{
    public IDatosUnidad Unidad => Datos;
}

public sealed class GuardarFarmaciaValidator : GuardarUnidadValidator<GuardarFarmaciaCommand>
{
    public GuardarFarmaciaValidator()
    {
        RuleFor(x => x.Datos.TipoPropiedad).IsInEnum().OverridePropertyName("tipoPropiedad");
        RuleFor(x => x.Datos.Horarios).Must(h => h is null || h.All(x => x is not null && Enum.IsDefined(x.DiaSemana)
                && (x.Cerrado || x.AbreA is not null && x.CierraA is not null && x.AbreA != x.CierraA)))
            .WithMessage("Cada día abierto necesita una hora de apertura y otra de cierre distintas.")
            .Must(h => h is null || h.Select(x => x?.DiaSemana).Distinct().Count() == h.Count)
            .WithMessage("Hay días repetidos en el horario.")
            .OverridePropertyName("horarios");
    }
}

public sealed class GuardarFarmaciaHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<GuardarFarmaciaCommand, FarmaciaAdminDto>
{
    public async Task<FarmaciaAdminDto> Handle(GuardarFarmaciaCommand cmd, CancellationToken ct)
    {
        var datos = cmd.Datos;
        var esNueva = cmd.FarmaciaId is null;
        var farmacia = cmd.FarmaciaId is { } id
            ? await db.Farmacias.Include(f => f.Horarios).SingleOrDefaultAsync(f => f.Id == id, ct)
                ?? throw new NoEncontradoException(FarmaciaAdmin.NoExiste)
            : new Farmacia();

        var codigo = datos.CodigoNormalizado();
        if (await db.Farmacias.AnyAsync(f => f.Id != farmacia.Id && f.Codigo.ToUpper() == codigo, ct))
            throw GuardadoExtensions.ErrorDeCampo("codigo", EscrituraUnidad.CodigoRepetido);
        var municipio = await db.MunicipioAsync(datos, ct);
        await ComprobarAlmacen(farmacia, datos, ct);

        farmacia.Codigo = codigo;
        farmacia.Nombre = datos.Nombre.Trim();
        farmacia.Direccion = datos.Direccion.Trim();
        farmacia.Telefono = datos.Telefono.NuloSiVacio();
        farmacia.Estado = datos.Estado;
        farmacia.MunicipioId = municipio.Id;
        farmacia.Ubicacion = datos.Punto();
        farmacia.TipoPropiedad = datos.TipoPropiedad;
        farmacia.AlmacenId = datos.AlmacenId;
        farmacia.TieneConexionFija = datos.TieneConexionFija;

        if (esNueva) db.Farmacias.Add(farmacia);
        ActualizarHorarios(farmacia, datos.Horarios ?? []);

        db.AuditLogs.Add(new AuditLog
        {
            UsuarioId = actual.Id,
            Accion = esNueva ? "FARMACIA_CREADA" : "FARMACIA_ACTUALIZADA",
            Entidad = nameof(Farmacia),
            EntidadId = farmacia.Id,
        });
        await db.GuardarAsync(EscrituraUnidad.Conflicto, ct);
        return await FarmaciaAdmin.ObtenerAsync(db, farmacia.Id, ct);
    }

    private async Task ComprobarAlmacen(Farmacia farmacia, GuardarFarmaciaRequest datos, CancellationToken ct)
    {
        if (datos.AlmacenId is not { } almacenId) return;
        var estado = await db.Almacenes.Where(a => a.Id == almacenId)
            .Select(a => (EstadoUnidad?)a.Estado).SingleOrDefaultAsync(ct)
            ?? throw GuardadoExtensions.ErrorDeCampo("almacenId", "El almacén no existe.");
        // Una farmacia inactiva puede conservar el que tenía; las demás necesitan uno en uso
        if (estado == EstadoUnidad.Inactiva
            && (datos.Estado != EstadoUnidad.Inactiva || farmacia.AlmacenId != almacenId))
            throw GuardadoExtensions.ErrorDeCampo("almacenId", "Ese almacén está fuera de servicio. Elige otro.");
    }

    private void ActualizarHorarios(Farmacia farmacia, IReadOnlyList<HorarioFarmaciaDto> horarios)
    {
        foreach (var dato in horarios)
        {
            var horario = farmacia.Horarios.SingleOrDefault(h => h.DiaSemana == dato.DiaSemana);
            if (horario is null)
            {
                horario = new HorarioFarmacia { FarmaciaId = farmacia.Id, DiaSemana = dato.DiaSemana };
                db.HorariosFarmacia.Add(horario);
            }
            horario.Cerrado = dato.Cerrado;
            horario.AbreA = dato.Cerrado ? null : dato.AbreA;
            horario.CierraA = dato.Cerrado ? null : dato.CierraA;
        }

        var dias = horarios.Select(h => h.DiaSemana).ToHashSet();
        db.HorariosFarmacia.RemoveRange(farmacia.Horarios.Where(h => !dias.Contains(h.DiaSemana)).ToList());
    }
}

internal static class FarmaciaAdmin
{
    public const string NoExiste = "La farmacia solicitada no existe.";

    public static readonly Expression<Func<Farmacia, FarmaciaAdminDto>> Proyeccion = f => new FarmaciaAdminDto(
        f.Id, f.Codigo, f.Nombre, f.Direccion, f.Telefono, f.Estado,
        f.Municipio.ProvinciaId, f.Municipio.Provincia.Nombre, f.MunicipioId, f.Municipio.Nombre,
        EscrituraUnidad.Latitud(f.Ubicacion), EscrituraUnidad.Longitud(f.Ubicacion), f.TipoPropiedad,
        f.AlmacenId, f.Almacen == null ? null : f.Almacen.Nombre, f.TieneConexionFija,
        f.Horarios.Select(h => new HorarioFarmaciaDto(h.DiaSemana, h.AbreA, h.CierraA, h.Cerrado)).ToList());

    public static async Task<FarmaciaAdminDto> ObtenerAsync(IAbastoDbContext db, Guid id, CancellationToken ct) =>
        await db.Farmacias.AsNoTracking().Where(f => f.Id == id).Select(Proyeccion).SingleOrDefaultAsync(ct)
        ?? throw new NoEncontradoException(NoExiste);
}
