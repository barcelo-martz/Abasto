using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Cuenta;

/// <param name="FarmaciasConExistencia">En cuántas farmacias en servicio hay ahora, sin contar lo vencido.</param>
public sealed record MedicamentoFavoritoDto(
    Guid ProductoId, string Codigo, string Nombre, string? Concentracion, string? Presentacion, bool RequiereReceta,
    int FarmaciasConExistencia, DateTime GuardadoEn);

public sealed record FarmaciaFavoritaDto(
    Guid FarmaciaId, string Nombre, string Direccion, string Municipio, string? Telefono, EstadoUnidad Estado,
    double Latitud, double Longitud, DateTime GuardadoEn);

/// <summary>Lo que el ciudadano guardó para volver a consultarlo, lo último primero.</summary>
public sealed record FavoritosDto(
    IReadOnlyList<MedicamentoFavoritoDto> Medicamentos, IReadOnlyList<FarmaciaFavoritaDto> Farmacias);

public sealed record ListarFavoritosQuery : IRequest<FavoritosDto>;

public sealed class ListarFavoritosHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<ListarFavoritosQuery, FavoritosDto>
{
    public async Task<FavoritosDto> Handle(ListarFavoritosQuery q, CancellationToken ct)
    {
        var id = actual.AsegurarCiudadano();
        var hoy = reloj.HoyEnCuba();
        var suyos = db.Favoritos.AsNoTracking().Where(f => f.UsuarioId == id);

        // Un producto retirado del catálogo deja de aparecer, aunque el favorito se conserve
        var medicamentos = await (
                from f in suyos
                join p in db.Productos on f.ProductoId equals p.Id
                where f.Tipo == TipoFavorito.Producto && p.Activo
                orderby f.CreadoEn descending
                select new MedicamentoFavoritoDto(
                    p.Id, p.Codigo, p.Nombre, p.Concentracion, p.Presentacion, p.RequiereReceta,
                    db.Inventarios.Count(i => i.ProductoId == p.Id && i.FarmaciaId != null
                        && i.Farmacia!.Estado == EstadoUnidad.Activa
                        && i.Cantidad > i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad)),
                    f.CreadoEn))
            .ToListAsync(ct);

        var farmacias = await (
                from f in suyos
                join fa in db.Farmacias on f.FarmaciaId equals fa.Id
                where f.Tipo == TipoFavorito.Farmacia
                orderby f.CreadoEn descending
                select new
                {
                    fa.Id, fa.Nombre, fa.Direccion, Municipio = fa.Municipio.Nombre, fa.Telefono, fa.Estado,
                    fa.Ubicacion, f.CreadoEn,
                })
            .ToListAsync(ct);

        return new FavoritosDto(
            medicamentos,
            farmacias.Select(f => new FarmaciaFavoritaDto(
                f.Id, f.Nombre, f.Direccion, f.Municipio, f.Telefono, f.Estado, f.Ubicacion.Y, f.Ubicacion.X,
                f.CreadoEn)).ToList());
    }
}

/// <summary>Guarda o quita un medicamento o una farmacia. Repetirlo no cambia nada.</summary>
public sealed record CambiarFavoritoCommand(TipoFavorito Tipo, Guid Id, bool Guardar) : IRequest;

public sealed class CambiarFavoritoHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<CambiarFavoritoCommand>
{
    public async Task Handle(CambiarFavoritoCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.AsegurarCiudadano();
        var esProducto = cmd.Tipo == TipoFavorito.Producto;
        var existente = await db.Favoritos.SingleOrDefaultAsync(f => f.UsuarioId == usuarioId
            && (esProducto ? f.ProductoId == cmd.Id : f.FarmaciaId == cmd.Id), ct);

        if (!cmd.Guardar)
        {
            if (existente is null) return;
            db.Favoritos.Remove(existente);
            await db.SaveChangesAsync(ct);
            return;
        }

        if (existente is not null) return;
        var existe = esProducto
            ? await db.Productos.AnyAsync(p => p.Id == cmd.Id && p.Activo, ct)
            : await db.Farmacias.AnyAsync(f => f.Id == cmd.Id, ct);
        if (!existe)
            throw new NoEncontradoException(esProducto
                ? "Ese medicamento no está en el catálogo."
                : "Esa farmacia no existe.");

        db.Favoritos.Add(new Favorito
        {
            UsuarioId = usuarioId,
            Tipo = cmd.Tipo,
            ProductoId = esProducto ? cmd.Id : null,
            FarmaciaId = esProducto ? null : cmd.Id,
        });
        // Dos pestañas pueden guardar lo mismo a la vez: el índice único lo impide y aquí no es un error
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            if (!await db.Favoritos.AsNoTracking().AnyAsync(f => f.UsuarioId == usuarioId
                    && (esProducto ? f.ProductoId == cmd.Id : f.FarmaciaId == cmd.Id), ct))
                throw;
        }
    }
}
