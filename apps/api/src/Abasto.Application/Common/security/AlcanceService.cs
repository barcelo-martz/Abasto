using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Common.Security;

/// <summary>Dueña de un inventario: una farmacia o un almacén.</summary>
public readonly record struct Unidad(Guid Id, bool EsAlmacen)
{
    public static Unidad Farmacia(Guid id) => new(id, false);
    public static Unidad Almacen(Guid id) => new(id, true);
}

public enum AccionFarmacia { Ver, ModificarInventario, AjustarLimites, EditarDatos }

public sealed class AlcanceService(ICurrentUser usuario, IAbastoDbContext db)
{
    public IQueryable<Farmacia> FarmaciasVisibles() => usuario.Rol switch
    {
        RolUsuario.Administrador => db.Farmacias,
        RolUsuario.SupervisorMunicipal => db.Farmacias.Where(f => f.MunicipioId == usuario.MunicipioId),
        RolUsuario.PersonalFarmacia => db.Farmacias.Where(f => f.Id == usuario.FarmaciaId),
        RolUsuario.PersonalAlmacen => db.Farmacias.Where(f => f.AlmacenId == usuario.AlmacenId),
        _ => db.Farmacias.Where(_ => false),
    };

    public async Task<bool> PuedeAsync(AccionFarmacia accion, Guid farmaciaId, CancellationToken ct)
    {
        switch (usuario.Rol)
        {
            case RolUsuario.Administrador:
                return accion is AccionFarmacia.Ver or AccionFarmacia.EditarDatos;

            case RolUsuario.PersonalFarmacia:
                return usuario.FarmaciaId == farmaciaId
                    && (accion is AccionFarmacia.Ver or AccionFarmacia.ModificarInventario or AccionFarmacia.EditarDatos);

            case RolUsuario.SupervisorMunicipal:
                if (accion is not (AccionFarmacia.Ver or AccionFarmacia.AjustarLimites) || usuario.MunicipioId is null)
                    return false;
                return await db.Farmacias.AnyAsync(
                    f => f.Id == farmaciaId && f.MunicipioId == usuario.MunicipioId, ct);

            case RolUsuario.PersonalAlmacen:
                if (accion != AccionFarmacia.Ver || usuario.AlmacenId is null) return false;
                return await db.Farmacias.AnyAsync(
                    f => f.Id == farmaciaId && f.AlmacenId == usuario.AlmacenId, ct);

            default:
                return false;
        }
    }

    public async Task AsegurarAsync(AccionFarmacia accion, Guid farmaciaId, CancellationToken ct)
    {
        if (!await PuedeAsync(accion, farmaciaId, ct))
            throw new ProhibidoException("No tienes permiso para esta operación sobre la farmacia.");
    }

    /// <summary>El inventario lo ve quien supervisa la unidad, pero solo lo cambia su propio personal.</summary>
    public async Task AsegurarInventarioAsync(Unidad unidad, bool modificar, CancellationToken ct)
    {
        if (!unidad.EsAlmacen)
            await AsegurarAsync(modificar ? AccionFarmacia.ModificarInventario : AccionFarmacia.Ver, unidad.Id, ct);
        else if (!PuedeAccederAlmacen(unidad.Id) || modificar && usuario.Rol != RolUsuario.PersonalAlmacen)
            throw new ProhibidoException("No tienes permiso para esta operación sobre el almacén.");
    }

    public IQueryable<Distribucion> DistribucionesVisibles() => usuario.Rol switch
    {
        RolUsuario.Administrador => db.Distribuciones,
        RolUsuario.SupervisorMunicipal => db.Distribuciones.Where(d => d.Farmacia.MunicipioId == usuario.MunicipioId),
        RolUsuario.PersonalFarmacia => db.Distribuciones.Where(d => d.FarmaciaId == usuario.FarmaciaId),
        RolUsuario.PersonalAlmacen => db.Distribuciones.Where(d => d.AlmacenId == usuario.AlmacenId),
        _ => db.Distribuciones.Where(_ => false),
    };

    /// <summary>La farmacia ve los que pide y los que cede; el supervisor, los que piden las farmacias de su municipio.</summary>
    public IQueryable<Traslado> TrasladosVisibles() => usuario.Rol switch
    {
        RolUsuario.Administrador => db.Traslados,
        RolUsuario.SupervisorMunicipal => db.Traslados.Where(t => db.Farmacias.Any(
            f => f.Id == t.FarmaciaDestinoId && f.MunicipioId == usuario.MunicipioId)),
        RolUsuario.PersonalFarmacia => db.Traslados.Where(
            t => t.FarmaciaDestinoId == usuario.FarmaciaId || t.FarmaciaOrigenId == usuario.FarmaciaId),
        _ => db.Traslados.Where(_ => false),
    };

    public bool PuedeAccederAlmacen(Guid almacenId) =>
        usuario.Rol == RolUsuario.Administrador
        || (usuario.Rol == RolUsuario.PersonalAlmacen && usuario.AlmacenId == almacenId);
}
