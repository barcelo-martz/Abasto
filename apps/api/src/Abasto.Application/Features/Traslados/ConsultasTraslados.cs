using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Traslados;

/// <param name="CantidadAprobada">Lo que autorizó el supervisor; nulo mientras no se aprueba.</param>
/// <param name="ResueltoEn">Cuándo se aprobó, se rechazó o se canceló.</param>
/// <param name="DisponibleOrigen">Lo que tiene ahora la farmacia de origen; solo mientras espera respuesta.</param>
public sealed record TrasladoDto(
    Guid Id, string Codigo, EstadoTraslado Estado, Guid FarmaciaOrigenId, string FarmaciaOrigen,
    Guid FarmaciaDestinoId, string FarmaciaDestino, Guid ProductoId, string Producto, string? Concentracion,
    UnidadInventario UnidadInventario, decimal CantidadSolicitada, decimal? CantidadAprobada, string Motivo,
    string? ComentarioResolucion, string SolicitadoPor, DateTime SolicitadoEn, DateTime? ResueltoEn,
    decimal? DisponibleOrigen);

/// <summary>Una farmacia del municipio que tiene el producto.</summary>
public sealed record OrigenTrasladoDto(Guid FarmaciaId, string Nombre, string Direccion, decimal Disponible);

/// <summary>Traslados del alcance de quien consulta: primero los que esperan algo, luego los más recientes.</summary>
public sealed record ListarTrasladosQuery(EstadoTraslado? Estado = null) : IRequest<IReadOnlyList<TrasladoDto>>;

public sealed class ListarTrasladosHandler(IAbastoDbContext db, AlcanceService alcance, TimeProvider reloj)
    : IRequestHandler<ListarTrasladosQuery, IReadOnlyList<TrasladoDto>>
{
    private const int Maximo = 200;

    public async Task<IReadOnlyList<TrasladoDto>> Handle(ListarTrasladosQuery q, CancellationToken ct)
    {
        var traslados = alcance.TrasladosVisibles();
        if (q.Estado is { } estado) traslados = traslados.Where(t => t.Estado == estado);
        var ids = await traslados
            .OrderBy(t => t.Estado != EstadoTraslado.Solicitado && t.Estado != EstadoTraslado.EnTransito)
            .ThenByDescending(t => t.CreadoEn).ThenByDescending(t => t.Id)
            .Select(t => t.Id).Take(Maximo).ToListAsync(ct);

        var porId = (await db.Proyectar(db.Traslados.Where(t => ids.Contains(t.Id)), reloj.HoyEnCuba(), ct))
            .ToDictionary(t => t.Id);
        return ids.Select(id => porId[id]).ToList();
    }
}

public sealed record ObtenerTrasladoQuery(Guid Id) : IRequest<TrasladoDto>;

public sealed class ObtenerTrasladoHandler(IAbastoDbContext db, AlcanceService alcance, TimeProvider reloj)
    : IRequestHandler<ObtenerTrasladoQuery, TrasladoDto>
{
    public async Task<TrasladoDto> Handle(ObtenerTrasladoQuery q, CancellationToken ct) =>
        (await db.Proyectar(alcance.TrasladosVisibles().Where(t => t.Id == q.Id), reloj.HoyEnCuba(), ct))
        .SingleOrDefault() ?? throw new NoEncontradoException("El traslado solicitado no existe.");
}

/// <summary>Farmacias en servicio del municipio que pueden ceder un producto, de la que más tiene a la que menos.</summary>
public sealed record OrigenesTrasladoQuery(Guid ProductoId) : IRequest<IReadOnlyList<OrigenTrasladoDto>>;

public sealed class OrigenesTrasladoHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<OrigenesTrasladoQuery, IReadOnlyList<OrigenTrasladoDto>>
{
    public async Task<IReadOnlyList<OrigenTrasladoDto>> Handle(OrigenesTrasladoQuery q, CancellationToken ct)
    {
        var destino = await db.DestinoDelUsuarioAsync(actual, ct);
        var hoy = reloj.HoyEnCuba();

        var origenes = await (
                from i in db.Inventarios.AsNoTracking()
                join f in db.Farmacias on i.FarmaciaId equals f.Id
                where i.ProductoId == q.ProductoId && f.Id != destino.Id && f.MunicipioId == destino.MunicipioId
                    && f.Estado == EstadoUnidad.Activa
                select new
                {
                    f.Id,
                    f.Nombre,
                    f.Direccion,
                    Disponible = i.Cantidad - i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad),
                })
            .ToListAsync(ct);
        return origenes.Where(o => o.Disponible > 0)
            .OrderByDescending(o => o.Disponible).ThenBy(o => o.Nombre)
            .Select(o => new OrigenTrasladoDto(o.Id, o.Nombre, o.Direccion, o.Disponible))
            .ToList();
    }
}

internal static class ProyeccionTraslados
{
    public static Task<List<TrasladoDto>> Proyectar(
        this IAbastoDbContext db, IQueryable<Traslado> traslados, DateOnly hoy, CancellationToken ct) => (
            from t in traslados.AsNoTracking()
            from d in t.Detalles
            join p in db.Productos on d.ProductoId equals p.Id
            join o in db.Farmacias on t.FarmaciaOrigenId equals o.Id
            join de in db.Farmacias on t.FarmaciaDestinoId equals de.Id
            join u in db.Usuarios on t.SolicitadoPorId equals u.Id
            let disponible = db.Inventarios
                .Where(i => i.FarmaciaId == t.FarmaciaOrigenId && i.ProductoId == d.ProductoId)
                .Select(i => i.Cantidad - i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad))
                .FirstOrDefault()
            select new TrasladoDto(
                t.Id, t.Codigo, t.Estado, o.Id, o.Nombre, de.Id, de.Nombre, p.Id, p.Nombre, p.Concentracion,
                p.UnidadInventario, d.CantidadSolicitada, d.CantidadAprobada, t.Motivo, t.ComentarioResolucion,
                u.Nombres + " " + u.Apellidos, t.CreadoEn, t.ResueltoEn,
                t.Estado == EstadoTraslado.Solicitado ? disponible : null))
        .ToListAsync(ct);

    /// <summary>La farmacia de quien pide: solo su personal solicita y recibe traslados.</summary>
    public static async Task<Farmacia> DestinoDelUsuarioAsync(
        this IAbastoDbContext db, ICurrentUser actual, CancellationToken ct)
    {
        if (actual.Rol != RolUsuario.PersonalFarmacia || actual.FarmaciaId is not { } farmaciaId)
            throw new ProhibidoException("Solo el personal de una farmacia solicita traslados.");
        return await db.Farmacias.AsNoTracking().SingleAsync(f => f.Id == farmaciaId, ct);
    }
}
