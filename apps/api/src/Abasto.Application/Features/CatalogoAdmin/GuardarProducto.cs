using System.Globalization;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.CatalogoAdmin;

/// <param name="Categoria">Nombre de la categoría; si no existe, se crea. Igual con los principios activos.</param>
public sealed record GuardarProductoRequest(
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
    IReadOnlyList<PrincipioActivoDto>? PrincipiosActivos,
    GuiaDto? Guia);

/// <param name="ProductoId">Nulo para crear uno nuevo.</param>
public sealed record GuardarProductoCommand(Guid? ProductoId, GuardarProductoRequest Datos)
    : IRequest<ProductoAdminDto>;

public sealed class GuardarProductoValidator : AbstractValidator<GuardarProductoCommand>
{
    public GuardarProductoValidator()
    {
        RuleFor(x => x.Datos.Codigo).NotEmpty().WithMessage("Escribe el código del producto.")
            .MaximumLength(50).OverridePropertyName("codigo");
        RuleFor(x => x.Datos.Nombre).NotEmpty().WithMessage("Escribe el nombre genérico.")
            .MaximumLength(200).OverridePropertyName("nombre");
        RuleFor(x => x.Datos.NombreComercial).MaximumLength(200).OverridePropertyName("nombreComercial");
        RuleFor(x => x.Datos.Tipo).IsInEnum().OverridePropertyName("tipo");
        RuleFor(x => x.Datos.Categoria).NotEmpty().WithMessage("Indica la categoría.")
            .MaximumLength(100).OverridePropertyName("categoria");
        RuleFor(x => x.Datos.FormaFarmaceutica).IsInEnum().OverridePropertyName("formaFarmaceutica");
        RuleFor(x => x.Datos.ViaAdministracion).IsInEnum().OverridePropertyName("viaAdministracion");
        RuleFor(x => x.Datos.Concentracion).MaximumLength(100).OverridePropertyName("concentracion");
        RuleFor(x => x.Datos.Presentacion).NotEmpty().WithMessage("Indica la presentación.")
            .MaximumLength(150).OverridePropertyName("presentacion");
        RuleFor(x => x.Datos.UnidadInventario).IsInEnum().OverridePropertyName("unidadInventario");
        RuleFor(x => x.Datos.PrincipiosActivos).Must(p => p is null || p.All(x => x is not null
                && !string.IsNullOrWhiteSpace(x.Nombre) && x.Nombre.Trim().Length <= 150
                && x.Cantidad is null or (> 0 and < 100_000_000) && (x.Unidad?.Trim().Length ?? 0) <= 20))
            .WithMessage("Revisa los principios activos: cada uno necesita nombre y una cantidad válida.")
            .OverridePropertyName("principiosActivos");
        RuleFor(x => x.Datos.Guia!.ParaQueSirve).NotEmpty().WithMessage("Explica para qué sirve.")
            .MaximumLength(2000).OverridePropertyName("paraQueSirve").When(x => x.Datos.Guia is not null);
        RuleFor(x => x.Datos.Guia!.Descripcion).MaximumLength(4000)
            .OverridePropertyName("descripcion").When(x => x.Datos.Guia is not null);
        RuleFor(x => x.Datos.Guia!.Advertencias).MaximumLength(4000)
            .OverridePropertyName("advertencias").When(x => x.Datos.Guia is not null);
        RuleFor(x => x.Datos.Guia!.Conservacion).MaximumLength(2000)
            .OverridePropertyName("conservacion").When(x => x.Datos.Guia is not null);
        RuleFor(x => x.Datos.Guia!.Fuente).MaximumLength(250)
            .OverridePropertyName("fuente").When(x => x.Datos.Guia is not null);

        When(x => x.Datos.Tipo == TipoProducto.Medicamento, () =>
        {
            RuleFor(x => x.Datos.FormaFarmaceutica).NotNull().WithMessage("Elige la forma farmacéutica.")
                .OverridePropertyName("formaFarmaceutica");
            RuleFor(x => x.Datos.PrincipiosActivos).NotEmpty()
                .WithMessage("Añade al menos un principio activo.").OverridePropertyName("principiosActivos");
        }).Otherwise(() =>
            RuleFor(x => x.Datos).Must(d => d.FormaFarmaceutica is null && d.ViaAdministracion is null
                    && !d.RequiereReceta && d.PrincipiosActivos is null or { Count: 0 })
                .WithMessage("Un insumo no lleva forma farmacéutica, vía, receta ni principios activos.")
                .OverridePropertyName("tipo"));
    }
}

public sealed class GuardarProductoHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<GuardarProductoCommand, ProductoAdminDto>
{
    public async Task<ProductoAdminDto> Handle(GuardarProductoCommand cmd, CancellationToken ct)
    {
        var datos = cmd.Datos;
        var producto = cmd.ProductoId is { } id
            ? await db.Productos.Include(p => p.PrincipiosActivos).Include(p => p.Guia)
                .SingleOrDefaultAsync(p => p.Id == id, ct) ?? throw new NoEncontradoException(ProductoAdmin.NoExiste)
            : new Producto();
        var esNuevo = cmd.ProductoId is null;

        var codigo = datos.Codigo.Trim().ToUpperInvariant();
        await ComprobarRepetidos(producto.Id, codigo, datos, ct);
        if (!esNuevo) await ComprobarUnidad(producto, datos, ct);

        producto.Codigo = codigo;
        producto.Nombre = datos.Nombre.Trim();
        producto.NombreComercial = datos.NombreComercial.NuloSiVacio();
        producto.Tipo = datos.Tipo;
        producto.CategoriaId = await ResolverCategoria(datos.Categoria.Trim(), datos.Tipo, ct);
        producto.FormaFarmaceutica = datos.FormaFarmaceutica;
        producto.ViaAdministracion = datos.ViaAdministracion;
        producto.Concentracion = datos.Concentracion.NuloSiVacio();
        producto.Presentacion = datos.Presentacion.NuloSiVacio();
        producto.UnidadInventario = datos.UnidadInventario;
        producto.RequiereReceta = datos.RequiereReceta;

        if (esNuevo) db.Productos.Add(producto);
        await ActualizarPrincipios(producto, datos.PrincipiosActivos ?? [], ct);
        ActualizarGuia(producto, datos.Guia);

        db.AuditLogs.Add(new AuditLog
        {
            UsuarioId = actual.Id,
            Accion = esNuevo ? "PRODUCTO_CREADO" : "PRODUCTO_ACTUALIZADO",
            Entidad = nameof(Producto),
            EntidadId = producto.Id,
        });
        await db.GuardarAsync("Otra persona cambió el catálogo a la vez. Inténtalo de nuevo.", ct);
        return await ProductoAdmin.ObtenerAsync(db, producto.Id, ct);
    }

    private async Task ComprobarRepetidos(
        Guid productoId, string codigo, GuardarProductoRequest datos, CancellationToken ct)
    {
        var otros = db.Productos.Where(p => p.Id != productoId);
        if (await otros.AnyAsync(p => p.Codigo.ToUpper() == codigo, ct))
            throw GuardadoExtensions.ErrorDeCampo("codigo", "Ese código ya pertenece a otro producto.");

        // Dos fichas del mismo medicamento repartirían sus existencias y confundirían la búsqueda
        var (nombre, comercial) = (datos.Nombre.Trim(), datos.NombreComercial.NuloSiVacio() ?? "");
        var (concentracion, presentacion) =
            (datos.Concentracion.NuloSiVacio() ?? "", datos.Presentacion.NuloSiVacio() ?? "");
        var repetido = await otros
            .Where(p => p.FormaFarmaceutica == datos.FormaFarmaceutica
                && BusquedaTexto.Normalizar(p.Nombre) == BusquedaTexto.Normalizar(nombre)
                && BusquedaTexto.Normalizar(p.NombreComercial ?? "") == BusquedaTexto.Normalizar(comercial)
                && BusquedaTexto.Normalizar(p.Concentracion ?? "") == BusquedaTexto.Normalizar(concentracion)
                && BusquedaTexto.Normalizar(p.Presentacion ?? "") == BusquedaTexto.Normalizar(presentacion))
            .Select(p => p.Codigo)
            .FirstOrDefaultAsync(ct);
        if (repetido is not null)
            throw GuardadoExtensions.ErrorDeCampo("nombre", $"Este producto ya está en el catálogo con el código {repetido}.");
    }

    /// <summary>Con existencias registradas, cambiar la unidad haría pasar 20 tabletas por 20 frascos.</summary>
    private async Task ComprobarUnidad(Producto producto, GuardarProductoRequest datos, CancellationToken ct)
    {
        if (producto.Tipo == datos.Tipo && producto.UnidadInventario == datos.UnidadInventario) return;
        if (!await db.Inventarios.AnyAsync(i => i.ProductoId == producto.Id, ct)) return;

        throw GuardadoExtensions.ErrorDeCampo(
            producto.Tipo != datos.Tipo ? "tipo" : "unidadInventario",
            "Ya hay inventarios con este producto: no se puede cambiar.");
    }

    private async Task<Guid> ResolverCategoria(string nombre, TipoProducto tipo, CancellationToken ct)
    {
        var categoria = await db.Categorias
            .Where(c => BusquedaTexto.Normalizar(c.Nombre) == BusquedaTexto.Normalizar(nombre))
            .OrderBy(c => c.TipoProducto == tipo ? 0 : 1)
            .FirstOrDefaultAsync(ct);
        if (categoria?.TipoProducto is { } suyo && suyo != tipo)
            throw GuardadoExtensions.ErrorDeCampo("categoria", suyo == TipoProducto.Insumo
                ? "Esa categoría es de insumos."
                : "Esa categoría es de medicamentos.");
        if (categoria is null)
        {
            categoria = new Categoria { Nombre = nombre, TipoProducto = tipo };
            db.Categorias.Add(categoria);
        }
        return categoria.Id;
    }

    private async Task ActualizarPrincipios(
        Producto producto, IReadOnlyList<PrincipioActivoDto> principios, CancellationToken ct)
    {
        var vigentes = new HashSet<Guid>();
        var nuevos = new HashSet<string>(StringComparer.Create(
            CultureInfo.InvariantCulture, CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace));
        foreach (var dato in principios)
        {
            var nombre = dato.Nombre.Trim();
            var principio = await db.PrincipiosActivos.FirstOrDefaultAsync(
                p => BusquedaTexto.Normalizar(p.Nombre) == BusquedaTexto.Normalizar(nombre), ct);
            if (principio is null)
            {
                principio = new PrincipioActivo { Nombre = nombre };
                if (nuevos.Add(nombre)) db.PrincipiosActivos.Add(principio);
                else throw Repetido(nombre);
            }
            if (!vigentes.Add(principio.Id)) throw Repetido(nombre);

            var enlace = producto.PrincipiosActivos.FirstOrDefault(p => p.PrincipioActivoId == principio.Id);
            if (enlace is null)
            {
                enlace = new ProductoPrincipioActivo { ProductoId = producto.Id, PrincipioActivoId = principio.Id };
                db.ProductosPrincipiosActivos.Add(enlace);
            }
            enlace.Cantidad = dato.Cantidad;
            enlace.Unidad = dato.Cantidad is null ? null : dato.Unidad.NuloSiVacio();
        }

        db.ProductosPrincipiosActivos.RemoveRange(
            producto.PrincipiosActivos.Where(p => !vigentes.Contains(p.PrincipioActivoId)).ToList());

        static ValidationException Repetido(string nombre) =>
            GuardadoExtensions.ErrorDeCampo("principiosActivos", $"«{nombre}» está repetido.");
    }

    private void ActualizarGuia(Producto producto, GuiaDto? datos)
    {
        if (datos is null)
        {
            if (producto.Guia is not null) db.GuiasProducto.Remove(producto.Guia);
            return;
        }

        var nueva = new GuiaDto(datos.ParaQueSirve.Trim(), datos.Descripcion.NuloSiVacio(),
            datos.Advertencias.NuloSiVacio(), datos.Conservacion.NuloSiVacio(), datos.Fuente.NuloSiVacio());
        var guia = producto.Guia;
        if (guia is null)
        {
            guia = new GuiaProducto { ProductoId = producto.Id };
            db.GuiasProducto.Add(guia);
        }
        // Guardar sin tocar la ficha no cuenta como haberla revisado
        else if (nueva == new GuiaDto(
            guia.ParaQueSirve, guia.Descripcion, guia.Advertencias, guia.Conservacion, guia.Fuente)) return;

        guia.ParaQueSirve = nueva.ParaQueSirve;
        guia.Descripcion = nueva.Descripcion;
        guia.Advertencias = nueva.Advertencias;
        guia.Conservacion = nueva.Conservacion;
        guia.Fuente = nueva.Fuente;
        guia.RevisadoPorId = actual.Id;
        guia.RevisadoEn = reloj.GetUtcNow().UtcDateTime;
    }
}

public sealed record CambiarEstadoProductoRequest(bool Activo);

/// <summary>Retira un producto del catálogo o lo devuelve. No se borra: tiene inventarios e historial.</summary>
public sealed record CambiarEstadoProductoCommand(Guid ProductoId, bool Activo) : IRequest<ProductoAdminDto>;

public sealed class CambiarEstadoProductoHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<CambiarEstadoProductoCommand, ProductoAdminDto>
{
    public async Task<ProductoAdminDto> Handle(CambiarEstadoProductoCommand cmd, CancellationToken ct)
    {
        var producto = await db.Productos.SingleOrDefaultAsync(p => p.Id == cmd.ProductoId, ct)
            ?? throw new NoEncontradoException(ProductoAdmin.NoExiste);
        if (producto.Activo != cmd.Activo)
        {
            producto.Activo = cmd.Activo;
            db.AuditLogs.Add(new AuditLog
            {
                UsuarioId = actual.Id,
                Accion = cmd.Activo ? "PRODUCTO_ACTIVADO" : "PRODUCTO_DESACTIVADO",
                Entidad = nameof(Producto),
                EntidadId = producto.Id,
            });
            await db.SaveChangesAsync(ct);
        }
        return await ProductoAdmin.ObtenerAsync(db, producto.Id, ct);
    }
}
