using System.Linq.Expressions;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.CatalogoAdmin;

public sealed record PrincipioActivoDto(string Nombre, decimal? Cantidad, string? Unidad);

/// <summary>Ficha que ve el ciudadano. Nunca incluye dosis.</summary>
public sealed record GuiaDto(
    string ParaQueSirve, string? Descripcion, string? Advertencias, string? Conservacion, string? Fuente);

/// <param name="Inventarios">Farmacias y almacenes que lo tienen registrado, aunque esté agotado.</param>
public sealed record ProductoAdminDto(
    Guid Id,
    string Codigo,
    string Nombre,
    string? NombreComercial,
    TipoProducto Tipo,
    string Categoria,
    FormaFarmaceutica? FormaFarmaceutica,
    ViaAdministracion? ViaAdministracion,
    string? Concentracion,
    string? Presentacion,
    UnidadInventario UnidadInventario,
    bool RequiereReceta,
    bool Activo,
    IReadOnlyList<PrincipioActivoDto> PrincipiosActivos,
    GuiaDto? Guia,
    int Inventarios);

public sealed record CategoriaOpcionDto(string Nombre, TipoProducto? Tipo);

public sealed record OpcionesCatalogoDto(
    IReadOnlyList<CategoriaOpcionDto> Categorias, IReadOnlyList<string> PrincipiosActivos);

/// <summary>Catálogo completo, también lo desactivado. Sin paginar: el panel lo filtra entero.</summary>
public sealed record ListarProductosAdminQuery : IRequest<IReadOnlyList<ProductoAdminDto>>;

public sealed class ListarProductosAdminHandler(IAbastoDbContext db)
    : IRequestHandler<ListarProductosAdminQuery, IReadOnlyList<ProductoAdminDto>>
{
    public async Task<IReadOnlyList<ProductoAdminDto>> Handle(ListarProductosAdminQuery q, CancellationToken ct) =>
        await db.Productos.AsNoTracking()
            .OrderBy(p => p.Nombre).ThenBy(p => p.Codigo)
            .Select(ProductoAdmin.Proyeccion(db))
            .ToListAsync(ct);
}

public sealed record ObtenerProductoAdminQuery(Guid ProductoId) : IRequest<ProductoAdminDto>;

public sealed class ObtenerProductoAdminHandler(IAbastoDbContext db)
    : IRequestHandler<ObtenerProductoAdminQuery, ProductoAdminDto>
{
    public Task<ProductoAdminDto> Handle(ObtenerProductoAdminQuery q, CancellationToken ct) =>
        ProductoAdmin.ObtenerAsync(db, q.ProductoId, ct);
}

public sealed record ObtenerOpcionesCatalogoQuery : IRequest<OpcionesCatalogoDto>;

public sealed class ObtenerOpcionesCatalogoHandler(IAbastoDbContext db)
    : IRequestHandler<ObtenerOpcionesCatalogoQuery, OpcionesCatalogoDto>
{
    public async Task<OpcionesCatalogoDto> Handle(ObtenerOpcionesCatalogoQuery q, CancellationToken ct) => new(
        await db.Categorias.AsNoTracking().OrderBy(c => c.Nombre)
            .Select(c => new CategoriaOpcionDto(c.Nombre, c.TipoProducto)).ToListAsync(ct),
        await db.PrincipiosActivos.AsNoTracking().OrderBy(p => p.Nombre).Select(p => p.Nombre).ToListAsync(ct));
}

internal static class ProductoAdmin
{
    public const string NoExiste = "El producto solicitado no existe.";

    public static Expression<Func<Producto, ProductoAdminDto>> Proyeccion(IAbastoDbContext db) => p =>
        new ProductoAdminDto(
            p.Id, p.Codigo, p.Nombre, p.NombreComercial, p.Tipo, p.Categoria.Nombre,
            p.FormaFarmaceutica, p.ViaAdministracion, p.Concentracion, p.Presentacion,
            p.UnidadInventario, p.RequiereReceta, p.Activo,
            p.PrincipiosActivos.OrderBy(x => x.PrincipioActivo.Nombre)
                .Select(x => new PrincipioActivoDto(x.PrincipioActivo.Nombre, x.Cantidad, x.Unidad)).ToList(),
            p.Guia == null
                ? null
                : new GuiaDto(p.Guia.ParaQueSirve, p.Guia.Descripcion, p.Guia.Advertencias,
                    p.Guia.Conservacion, p.Guia.Fuente),
            db.Inventarios.Count(i => i.ProductoId == p.Id));

    public static async Task<ProductoAdminDto> ObtenerAsync(IAbastoDbContext db, Guid id, CancellationToken ct) =>
        await db.Productos.AsNoTracking().Where(p => p.Id == id).Select(Proyeccion(db)).SingleOrDefaultAsync(ct)
        ?? throw new NoEncontradoException(NoExiste);
}
