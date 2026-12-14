using Abasto.Application.Features.Catalogo;
using Abasto.Application.Common.Abstractions;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Identity;
using Abasto.Infrastructure.Persistence.Seed;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class CatalogoPublicoTests(BaseDatosFixture bd)
{
    private const string ContrasenaPruebas = "Prueba1234";

    private async Task PrepararDatos()
    {
        await using var db = bd.CrearContexto();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Admin:Correo"] = "admin@abasto.cu",
                ["Admin:Contrasena"] = ContrasenaPruebas,
                ["Seed:ContrasenaCuentas"] = ContrasenaPruebas,
            })
            .Build();

        await new AdminSeeder(db, new ContrasenaHasher(), config, NullLogger<AdminSeeder>.Instance)
            .EjecutarAsync();
        await new DatosDesarrolloSeeder(
            db,
            new ContrasenaHasher(),
            TimeProvider.System,
            config,
            NullLogger<DatosDesarrolloSeeder>.Instance).EjecutarAsync();
    }

    [Fact]
    public async Task Buscar_productos_devuelve_coincidencias_y_paginacion()
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();

        var pagina = await new BuscarProductosHandler(db, TimeProvider.System).Handle(
            new BuscarProductosQuery("Amoxicilina 500 mg", 1, 1),
            CancellationToken.None);

        var producto = Assert.Single(pagina.Items);
        Assert.Equal("MED-0003", producto.Codigo);
        Assert.Equal(1, pagina.Total);
        Assert.Equal(1, pagina.TotalPaginas);
        Assert.Contains("Amoxicilina", producto.PrincipiosActivos);
    }

    private async Task<PaginaProductosDto> Buscar(string consulta)
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();
        return await new BuscarProductosHandler(db, TimeProvider.System).Handle(
            new BuscarProductosQuery(consulta, 1, 20), CancellationToken.None);
    }

    [Theory]
    [InlineData("paracetmol", "MED-0001")]
    [InlineData("parasetamol", "MED-0001")]
    [InlineData("paracetm", "MED-0001")]
    [InlineData("ibuporfeno", "MED-0002")]
    [InlineData("amoxisilina 500mg", "MED-0003")]
    [InlineData("omeprasol", "MED-0008")]
    public async Task Buscar_productos_tolera_errores_leves_y_lo_indica(string consulta, string codigo)
    {
        var pagina = await Buscar(consulta);

        Assert.Contains(pagina.Items, p => p.Codigo == codigo);
        Assert.True(pagina.Aproximada);
    }

    [Theory]
    [InlineData("termometro", "INS-0001")]
    [InlineData("GASA ESTERIL", "INS-0003")]
    [InlineData("paracetamol 500mg", "MED-0001")]
    [InlineData("paracétamol", "MED-0001")]
    [InlineData("med-0007", "MED-0007")]
    public async Task Buscar_productos_ignora_tildes_y_mayusculas(string consulta, string codigo)
    {
        var pagina = await Buscar(consulta);

        Assert.Contains(pagina.Items, p => p.Codigo == codigo);
        Assert.False(pagina.Aproximada);
    }

    [Theory]
    [InlineData("paracetmol 999999")]
    [InlineData("qwertyuiop")]
    [InlineData("ibq")]
    [InlineData("100%_")]
    public async Task Buscar_productos_no_aproxima_dosis_ni_palabras_sin_parecido(string consulta)
    {
        var pagina = await Buscar(consulta);

        Assert.Empty(pagina.Items);
        Assert.False(pagina.Aproximada);
    }

    [Fact]
    public async Task Buscar_productos_encuentra_por_nombre_comercial_y_principio_activo()
    {
        await PrepararDatos();
        var letras = string.Concat(Guid.NewGuid().ToString("N").Select(c => (char)('a' + c % 26)));
        var comercial = "Zu" + letras[..10];
        var principio = "Wo" + letras[10..20];
        Guid id;
        await using (var db = bd.CrearContexto())
        {
            var producto = new Producto
            {
                Codigo = $"HU1-{letras[..8]}", Nombre = $"Genérico {letras[20..]}", NombreComercial = comercial,
                Tipo = TipoProducto.Medicamento, Activo = true, CategoriaId = (await db.Categorias.FirstAsync()).Id,
            };
            db.Productos.Add(producto);
            db.ProductosPrincipiosActivos.Add(new ProductoPrincipioActivo
            {
                Producto = producto, PrincipioActivo = new PrincipioActivo { Nombre = principio },
            });
            await db.SaveChangesAsync();
            id = producto.Id;
        }

        foreach (var nombre in new[] { comercial, principio })
        {
            var exacta = await Buscar(nombre);
            var conErrata = await Buscar(nombre.Remove(5, 1));

            Assert.Equal(id, Assert.Single(exacta.Items).Id);
            Assert.Contains(conErrata.Items, p => p.Id == id);
            Assert.True(conErrata.Aproximada);
        }
    }

    [Fact]
    public async Task Buscar_productos_filtra_por_tipo_de_producto()
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();

        var pagina = await new BuscarProductosHandler(db, TimeProvider.System).Handle(
            new BuscarProductosQuery(null, 1, 100, TipoProducto.Medicamento),
            CancellationToken.None);

        Assert.NotEmpty(pagina.Items);
        Assert.All(pagina.Items, producto => Assert.Equal(TipoProducto.Medicamento, producto.Tipo));
    }

    [Fact]
    public async Task Disponibilidad_ordena_por_distancia_y_devuelve_datos_de_mapa()
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();

        var productoId = await db.Productos
            .Where(p => p.Codigo == "MED-0003")
            .Select(p => p.Id)
            .SingleAsync();
        var pagina = await new BuscarDisponibilidadHandler(db, TimeProvider.System).Handle(
            new BuscarDisponibilidadQuery(
                productoId, null, 23.1385, -82.3995, null, false, false, null, 1, 20),
            CancellationToken.None);

        Assert.NotEmpty(pagina.Items);
        Assert.Equal("F-001", pagina.Items[0].CodigoFarmacia);
        Assert.Equal(TipoPropiedadFarmacia.Estatal, pagina.Items[0].TipoPropiedad);
        Assert.InRange(pagina.Items[0].DistanciaMetros!.Value, 0, 1);
        Assert.Contains(pagina.Items, item => item.EstadoDisponibilidad == EstadoDisponibilidad.SinInformacion);
    }

    [Fact]
    public async Task Disponibilidad_filtra_por_tipo_de_farmacia()
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();

        var productoId = await db.Productos
            .Where(p => p.Codigo == "MED-0003")
            .Select(p => p.Id)
            .SingleAsync();
        var pagina = await new BuscarDisponibilidadHandler(db, TimeProvider.System).Handle(
            new BuscarDisponibilidadQuery(
                productoId, null, null, null, null, false, false, TipoPropiedadFarmacia.Privada, 1, 20),
            CancellationToken.None);

        Assert.Empty(pagina.Items);
        Assert.Equal(0, pagina.Total);
    }

    [Fact]
    public async Task Disponibilidad_filtra_por_stock_verificado()
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();

        var productoId = await db.Productos
            .Where(p => p.Codigo == "MED-0003")
            .Select(p => p.Id)
            .SingleAsync();
        // La confianza depende de la antigüedad: se consulta en el instante del último dato
        var ultimoDato = await db.Inventarios
            .Where(i => i.ProductoId == productoId && i.FarmaciaId != null && i.Cantidad > 0)
            .MaxAsync(i => i.UltimaActualizacionEn);
        var pagina = await new BuscarDisponibilidadHandler(db, new RelojFijo(ultimoDato)).Handle(
            new BuscarDisponibilidadQuery(
                productoId, null, null, null, null, true, false, null, 1, 100),
            CancellationToken.None);

        Assert.NotEmpty(pagina.Items);
        Assert.All(pagina.Items, farmacia =>
        {
            Assert.True(farmacia.Cantidad > 0);
            Assert.Equal(NivelConfianza.Verificada, farmacia.NivelConfianza);
        });
    }

    [Fact]
    public async Task Directorio_de_farmacias_filtra_por_consulta_y_pagina()
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();

        var pagina = await new BuscarFarmaciasHandler(db, TimeProvider.System).Handle(
            new BuscarFarmaciasQuery("F-001", null, null, null, EstadoUnidad.Activa, false, 1, 1),
            CancellationToken.None);

        var farmacia = Assert.Single(pagina.Items);
        Assert.Equal("F-001", farmacia.Codigo);
        Assert.Equal("Plaza de la Revolución", farmacia.Municipio);
        Assert.Equal(7, farmacia.Horarios.Count);
        Assert.Equal(1, pagina.Total);
        Assert.Equal(1, pagina.TotalPaginas);
    }

    [Fact]
    public async Task Directorio_de_farmacias_filtra_por_municipio_y_propiedad()
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();
        var municipioId = await db.Farmacias
            .Where(f => f.Codigo == "F-001")
            .Select(f => f.MunicipioId)
            .SingleAsync();

        var pagina = await new BuscarFarmaciasHandler(db, TimeProvider.System).Handle(
            new BuscarFarmaciasQuery(
                null, null, municipioId, TipoPropiedadFarmacia.Estatal, null, false, 1, 100),
            CancellationToken.None);

        Assert.NotEmpty(pagina.Items);
        Assert.All(pagina.Items, farmacia =>
        {
            Assert.Equal(municipioId, farmacia.MunicipioId);
            Assert.Equal(TipoPropiedadFarmacia.Estatal, farmacia.TipoPropiedad);
        });
    }

    [Fact]
    public async Task Disponibilidad_aplica_el_filtro_de_horario_actual()
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();

        var productoId = await db.Productos
            .Where(p => p.Codigo == "MED-0003")
            .Select(p => p.Id)
            .SingleAsync();
        var instante = new DateTimeOffset(2026, 1, 1, 17, 0, 0, TimeSpan.Zero);
        var reloj = new RelojFijo(instante);
        var horaLocal = TimeZoneInfo.ConvertTime(
            instante,
            TimeZoneInfo.FindSystemTimeZoneById("America/Havana"));
        var dia = (DiaSemana)(((int)horaLocal.DayOfWeek + 6) % 7);
        var hora = TimeOnly.FromDateTime(horaLocal.DateTime);
        var esperadas = await db.Farmacias.AsNoTracking()
            .Where(f => f.Estado == EstadoUnidad.Activa && f.Horarios.Any(h =>
                h.DiaSemana == dia
                && !h.Cerrado
                && h.AbreA <= hora
                && h.CierraA > hora))
            .OrderBy(f => f.Nombre)
            .Select(f => f.Id)
            .Take(100)
            .ToListAsync();
        var pagina = await new BuscarDisponibilidadHandler(db, reloj).Handle(
            new BuscarDisponibilidadQuery(
                productoId, null, null, null, null, false, true, null, 1, 100),
            CancellationToken.None);

        Assert.Equal(esperadas, pagina.Items.Select(item => item.FarmaciaId));
    }

    [Fact]
    public async Task Fichas_de_producto_y_farmacia_incluyen_guia_y_horarios()
    {
        await PrepararDatos();
        await using var db = bd.CrearContexto();

        var productoId = await db.Productos
            .Where(p => p.Codigo == "MED-0003")
            .Select(p => p.Id)
            .SingleAsync();
        var producto = await new ObtenerProductoHandler(db, TimeProvider.System).Handle(
            new ObtenerProductoQuery(productoId),
            CancellationToken.None);
        var farmaciaId = await db.Farmacias
            .Where(f => f.Codigo == "F-001")
            .Select(f => f.Id)
            .SingleAsync();
        var farmacia = await new ObtenerFarmaciaHandler(db).Handle(
            new ObtenerFarmaciaQuery(farmaciaId),
            CancellationToken.None);

        Assert.NotNull(producto.Guia);
        Assert.Contains(producto.PrincipiosActivos, principio => principio.Nombre == "Amoxicilina");
        Assert.Equal(7, farmacia.Horarios.Count);
        Assert.Equal("Plaza de la Revolución", farmacia.Municipio);
    }

    [Fact]
    public void Disponibilidad_rechaza_coordenadas_incompletas_y_paginacion_fuera_de_rango()
    {
        var validator = new BuscarDisponibilidadQueryValidator();
        var query = new BuscarDisponibilidadQuery(
            Guid.NewGuid(), null, 23.1, null, null, false, false, null, 0, 101);

        var resultado = validator.Validate(query);

        Assert.False(resultado.IsValid);
        Assert.Contains(resultado.Errors, error => error.ErrorMessage.Contains("juntas"));
        Assert.Contains(resultado.Errors, error => error.PropertyName == "Pagina");
        Assert.Contains(resultado.Errors, error => error.PropertyName == "TamanoPagina");
    }
}
