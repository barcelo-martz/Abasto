using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.CatalogoAdmin;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class CatalogoAdminTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);

    // Solo letras: el buscador separa letras y números, y los trozos podrían coincidir con los de otra prueba
    private static string S() => string.Concat(Guid.NewGuid().ToByteArray().TakeLast(8).Select(b => (char)('a' + b % 26)));

    private static GuiaDto Guia(string paraQueSirve = "Alivia el dolor.") =>
        new(paraQueSirve, null, "Consulta a un profesional.", null, null);

    private static GuardarProductoRequest Medicamento(string s) => new(
        $"med-{s}", $"Genérico {s}", null, TipoProducto.Medicamento, $"Categoría {s}",
        FormaFarmaceutica.Tableta, ViaAdministracion.Oral, "500 mg", "Blíster de 10",
        UnidadInventario.Tableta, true, [new($"Ácido {s}", 500, "mg")], Guia());

    private async Task<UsuarioFalso> Administrador()
    {
        await using var db = bd.CrearContexto();
        var usuario = new Usuario
        {
            Correo = $"catalogo-{S()}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Ana",
            Apellidos = "Ruiz",
            Rol = RolUsuario.Administrador,
            Estado = EstadoUsuario.Activo,
        };
        db.Add(usuario);
        await db.SaveChangesAsync();
        return new UsuarioFalso { Id = usuario.Id, Rol = RolUsuario.Administrador };
    }

    private async Task<ProductoAdminDto> Guardar(
        GuardarProductoRequest datos, Guid? id = null, UsuarioFalso? usuario = null, DateTimeOffset? cuando = null)
    {
        usuario ??= await Administrador();
        var comando = new GuardarProductoCommand(id, datos);
        await new GuardarProductoValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new GuardarProductoHandler(db, usuario, new RelojFijo(cuando ?? Ahora)).Handle(comando, default);
    }

    private async Task<ProductoAdminDto> CambiarEstado(Guid id, bool activo)
    {
        var usuario = await Administrador();
        await using var db = bd.CrearContexto();
        return await new CambiarEstadoProductoHandler(db, usuario)
            .Handle(new CambiarEstadoProductoCommand(id, activo), default);
    }

    private async Task<PaginaProductosDto> Buscar(string termino)
    {
        await using var db = bd.CrearContexto();
        return await new BuscarProductosHandler(db, new RelojFijo(Ahora))
            .Handle(new BuscarProductosQuery(termino, 1, 20), default);
    }

    /// <summary>Una farmacia nueva da de alta el producto en su inventario.</summary>
    private async Task<RenglonInventarioDto> Inventariar(Guid productoId)
    {
        var s = S();
        await using var db = bd.CrearContexto();
        var farmacia = new Farmacia
        {
            Codigo = $"F-{s}",
            Nombre = $"Farmacia {s}",
            Direccion = "Calle 1",
            MunicipioId = TerritorioSeed.Municipios()[0].Id,
            Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = EstadoUnidad.Activa,
        };
        var usuario = new Usuario
        {
            Correo = $"farmacia-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Luisa",
            Apellidos = "Gómez",
            Rol = RolUsuario.PersonalFarmacia,
            Estado = EstadoUsuario.Activo,
            FarmaciaId = farmacia.Id,
        };
        db.AddRange(farmacia, usuario);
        await db.SaveChangesAsync();

        var actual = new UsuarioFalso
        {
            Id = usuario.Id,
            Rol = RolUsuario.PersonalFarmacia,
            FarmaciaId = farmacia.Id,
        };
        return await new RegistrarMovimientoHandler(db, new AlcanceService(actual, db), actual, new RelojFijo(Ahora))
            .Handle(new RegistrarMovimientoCommand(Unidad.Farmacia(farmacia.Id), new RegistrarMovimientoRequest(
                Guid.NewGuid(), productoId, TipoMovimiento.CargaInicial, 20, CodigoLote: "L1",
                FechaVencimiento: new DateOnly(2027, 12, 1), PrecioUnitario: 5)), default);
    }

    private static async Task RechazaCampo(string campo, Func<Task> accion)
    {
        var error = await Assert.ThrowsAsync<ValidationException>(accion);
        Assert.Contains(error.Errors, e => e.PropertyName == campo);
    }

    [Fact]
    public async Task Un_medicamento_nuevo_se_puede_buscar_e_inventariar()
    {
        var s = S();
        var usuario = await Administrador();

        var creado = await Guardar(Medicamento(s), usuario: usuario);

        Assert.Equal($"MED-{s}".ToUpperInvariant(), creado.Codigo);
        Assert.True(creado.Activo);
        Assert.Equal(creado.Id, Assert.Single((await Buscar($"generico {s}")).Items).Id);
        Assert.Equal(creado.Id, Assert.Single((await Buscar($"acido {s}")).Items).Id);
        Assert.Equal(20, (await Inventariar(creado.Id)).Cantidad);

        await using var db = bd.CrearContexto();
        Assert.True(await db.AuditLogs.AnyAsync(a =>
            a.EntidadId == creado.Id && a.Accion == "PRODUCTO_CREADO" && a.UsuarioId == usuario.Id));
    }

    [Fact]
    public async Task Reutiliza_categoria_y_principio_aunque_cambien_tildes_y_mayusculas()
    {
        var s = S();
        await Guardar(Medicamento(s));

        var otro = await Guardar(Medicamento(s) with
        {
            Codigo = $"otro-{s}",
            Concentracion = "250 mg",
            Categoria = $" CATEGORIA {s} ",
            PrincipiosActivos = [new($"acido {s}", 250, "mg")],
        });

        Assert.Equal($"Categoría {s}", otro.Categoria);
        Assert.Equal($"Ácido {s}", Assert.Single(otro.PrincipiosActivos).Nombre);
        await using var db = bd.CrearContexto();
        Assert.Equal(1, await db.Categorias.CountAsync(c => c.Nombre.EndsWith(s)));
        Assert.Equal(1, await db.PrincipiosActivos.CountAsync(p => p.Nombre.EndsWith(s)));
    }

    [Fact]
    public async Task Rechaza_codigo_y_producto_repetidos()
    {
        var s = S();
        await Guardar(Medicamento(s));

        await RechazaCampo("codigo", () => Guardar(Medicamento(s) with { Nombre = "Distinto" }));
        await RechazaCampo("nombre", () => Guardar(Medicamento(s) with
        {
            Codigo = $"otro-{s}",
            Nombre = $"GENERICO {s}",
        }));
    }

    [Fact]
    public async Task Rechaza_datos_incompletos_o_incoherentes()
    {
        var datos = Medicamento(S());

        await RechazaCampo("categoria", () => Guardar(datos with { Categoria = " " }));
        await RechazaCampo("presentacion", () => Guardar(datos with { Presentacion = null }));
        await RechazaCampo("formaFarmaceutica", () => Guardar(datos with { FormaFarmaceutica = null }));
        await RechazaCampo("principiosActivos", () => Guardar(datos with { PrincipiosActivos = [] }));
        await RechazaCampo("principiosActivos", () => Guardar(datos with
        {
            PrincipiosActivos = [new("Zinc nuevo áé", 1, "mg"), new("zinc nuevo ae", 2, "mg")],
        }));
        await RechazaCampo("paraQueSirve", () => Guardar(datos with { Guia = Guia(" ") }));
        await RechazaCampo("tipo", () => Guardar(datos with { Tipo = TipoProducto.Insumo }));
    }

    [Fact]
    public async Task Un_insumo_no_necesita_forma_ni_principio_pero_si_su_propia_categoria()
    {
        var s = S();
        await Guardar(Medicamento(s));
        var insumo = new GuardarProductoRequest(
            $"ins-{s}", $"Gasa {s}", null, TipoProducto.Insumo, $"Insumos {s}", null, null, null,
            "Paquete", UnidadInventario.Unidad, false, null, null);

        Assert.Empty((await Guardar(insumo)).PrincipiosActivos);
        await RechazaCampo("categoria", () => Guardar(insumo with
        {
            Codigo = $"ins2-{s}",
            Nombre = "Otra gasa",
            Categoria = $"Categoría {s}",
        }));
    }

    [Fact]
    public async Task Editar_sustituye_los_principios_y_solo_revisa_la_guia_si_cambia()
    {
        var s = S();
        var creado = await Guardar(Medicamento(s));
        var datos = Medicamento(s) with
        {
            Nombre = $"Corregido {s}",
            PrincipiosActivos = [new($"Ácido {s}", 400, "mg"), new($"Cafeína {s}", null, "mg")],
        };

        var editado = await Guardar(datos, creado.Id, cuando: Ahora.AddDays(1));

        Assert.Equal($"Corregido {s}", editado.Nombre);
        Assert.Equal([400m, null], editado.PrincipiosActivos.Select(p => p.Cantidad));
        Assert.Null(editado.PrincipiosActivos[1].Unidad);
        Assert.Equal(Ahora.UtcDateTime, await RevisadaEn(creado.Id));

        var final = await Guardar(datos with
        {
            PrincipiosActivos = [new($"Cafeína {s}", 50, "mg")],
            Guia = Guia("Otra explicación."),
        }, creado.Id, cuando: Ahora.AddDays(2));
        Assert.Equal($"Cafeína {s}", Assert.Single(final.PrincipiosActivos).Nombre);
        Assert.Equal(Ahora.AddDays(2).UtcDateTime, await RevisadaEn(creado.Id));

        Assert.Null((await Guardar(datos with { Guia = null }, creado.Id)).Guia);
        await Assert.ThrowsAsync<NoEncontradoException>(() => Guardar(Medicamento(S()), Guid.NewGuid()));
    }

    private async Task<DateTime?> RevisadaEn(Guid productoId)
    {
        await using var db = bd.CrearContexto();
        return await db.GuiasProducto.Where(g => g.ProductoId == productoId).Select(g => g.RevisadoEn).SingleAsync();
    }

    [Fact]
    public async Task Con_inventarios_no_se_cambia_la_unidad_pero_si_lo_demas()
    {
        var s = S();
        var creado = await Guardar(Medicamento(s));
        await Inventariar(creado.Id);

        await RechazaCampo("unidadInventario", () =>
            Guardar(Medicamento(s) with { UnidadInventario = UnidadInventario.Frasco }, creado.Id));
        var editado = await Guardar(Medicamento(s) with { NombreComercial = "Marca" }, creado.Id);

        Assert.Equal("Marca", editado.NombreComercial);
        Assert.Equal(1, editado.Inventarios);
    }

    [Fact]
    public async Task Desactivar_lo_quita_de_la_busqueda_y_reactivar_lo_devuelve()
    {
        var s = S();
        var creado = await Guardar(Medicamento(s));
        await Inventariar(creado.Id);

        Assert.False((await CambiarEstado(creado.Id, false)).Activo);
        Assert.DoesNotContain((await Buscar(s)).Items, p => p.Id == creado.Id);
        await Assert.ThrowsAsync<NoEncontradoException>(() => Inventariar(creado.Id));

        await using (var db = bd.CrearContexto())
        {
            var todos = await new ListarProductosAdminHandler(db).Handle(new ListarProductosAdminQuery(), default);
            Assert.Equal(1, Assert.Single(todos, p => p.Id == creado.Id).Inventarios);
        }

        Assert.True((await CambiarEstado(creado.Id, true)).Activo);
        Assert.Equal(creado.Id, Assert.Single((await Buscar(s)).Items).Id);
    }
}
