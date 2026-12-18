using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class AlternativasTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Hoy = new(2026, 12, 1);
    private static readonly Guid Aqui = TerritorioSeed.Municipios()[10].Id;
    private static readonly Guid Alla = TerritorioSeed.Municipios()[11].Id;

    private sealed record Escenario(
        Guid Consultado, Guid Jarabe, Guid Validada, Guid Combinado, Guid Retirado, Guid SinExistencia,
        Guid SoloVencido, Guid EnCerrada);

    /// <summary>
    /// Un medicamento que solo hay en otro municipio, y otros productos que comparten o no su principio activo.
    /// </summary>
    private async Task<Escenario> Preparar()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();
        var categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento };
        var principio = new PrincipioActivo { Nombre = $"Principio {s}" };
        var otro = new PrincipioActivo { Nombre = $"Otro {s}" };

        Producto Nuevo(string sufijo, FormaFarmaceutica forma, bool activo, params PrincipioActivo[] principios)
        {
            var producto = new Producto
            {
                Codigo = $"P-{s}{sufijo}",
                Nombre = $"Producto {s}{sufijo}",
                Tipo = TipoProducto.Medicamento,
                Categoria = categoria,
                FormaFarmaceutica = forma,
                Activo = activo,
            };
            foreach (var p in principios)
                producto.PrincipiosActivos.Add(new ProductoPrincipioActivo { Producto = producto, PrincipioActivo = p });
            return producto;
        }
        var consultado = Nuevo("a", FormaFarmaceutica.Tableta, true, principio);
        var jarabe = Nuevo("b", FormaFarmaceutica.Jarabe, true, principio);
        var validada = Nuevo("c", FormaFarmaceutica.Capsula, true, otro);
        var combinado = Nuevo("d", FormaFarmaceutica.Tableta, true, principio, otro);
        var retirado = Nuevo("e", FormaFarmaceutica.Tableta, false, principio);
        var sinExistencia = Nuevo("f", FormaFarmaceutica.Tableta, true, principio);
        var soloVencido = Nuevo("g", FormaFarmaceutica.Tableta, true, principio);
        var enCerrada = Nuevo("h", FormaFarmaceutica.Tableta, true, principio);

        Farmacia Farmacia(string sufijo, Guid municipio, EstadoUnidad estado = EstadoUnidad.Activa) => new()
        {
            Codigo = $"F-{s}{sufijo}",
            Nombre = $"Farmacia {s}{sufijo}",
            Direccion = "Calle 1",
            MunicipioId = municipio,
            Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = estado,
        };
        var aqui = Farmacia("a", Aqui);
        var cerrada = Farmacia("b", Aqui, EstadoUnidad.CerradaTemporalmente);
        var alla = Farmacia("c", Alla);

        Inventario Hay(Farmacia farmacia, Producto producto, decimal cantidad, int diasParaVencer = 300) => new()
        {
            FarmaciaId = farmacia.Id,
            ProductoId = producto.Id,
            Cantidad = cantidad,
            UltimaActualizacionEn = Ahora.UtcDateTime,
            Lotes = [new LoteInventario { Codigo = "L", Cantidad = cantidad, FechaVencimiento = Hoy.AddDays(diasParaVencer) }],
        };
        db.AddRange(categoria, principio, otro, consultado, jarabe, validada, combinado, retirado, sinExistencia,
            soloVencido, enCerrada, aqui, cerrada, alla);
        db.AddRange(
            Hay(aqui, consultado, 0), Hay(alla, consultado, 10),
            Hay(aqui, jarabe, 5), Hay(alla, jarabe, 2),
            Hay(aqui, validada, 3),
            Hay(aqui, combinado, 9), Hay(aqui, retirado, 9), Hay(aqui, sinExistencia, 0),
            Hay(aqui, soloVencido, 7, diasParaVencer: -1), Hay(cerrada, enCerrada, 8));
        db.AlternativasProducto.Add(new AlternativaProducto
        {
            ProductoId = consultado.Id,
            AlternativaId = validada.Id,
            Motivo = "Mismo efecto, validado por farmacología",
            EstadoValidacion = EstadoValidacionAlternativa.Validada,
        });
        await db.SaveChangesAsync();
        return new Escenario(consultado.Id, jarabe.Id, validada.Id, combinado.Id, retirado.Id, sinExistencia.Id,
            soloVencido.Id, enCerrada.Id);
    }

    private async Task<AlternativasDto> Buscar(Guid productoId, Guid? municipioId)
    {
        await using var db = bd.CrearContexto();
        return await new BuscarAlternativasHandler(db, new RelojFijo(Ahora))
            .Handle(new BuscarAlternativasQuery(productoId, municipioId), default);
    }

    [Fact]
    public async Task Agotado_en_el_municipio_propone_las_que_hay_con_el_mismo_principio_activo()
    {
        var e = await Preparar();

        var aqui = await Buscar(e.Consultado, Aqui);

        Assert.True(aqui.Agotado);
        Assert.Equal(0, aqui.FarmaciasConExistencia);
        // Primero la validada; luego, por principio activo. Ni combinados, ni retirados, ni lo que no se puede entregar
        Assert.Equal([e.Validada, e.Jarabe], aqui.Items.Select(a => a.Id));
        var validada = aqui.Items[0];
        Assert.Equal((true, "Mismo efecto, validado por farmacología", 1), (validada.Validada, validada.Motivo, validada.FarmaciasConExistencia));
        var jarabe = aqui.Items[1];
        Assert.Equal((false, FormaFarmaceutica.Jarabe, 1), (jarabe.Validada, jarabe.FormaFarmaceutica, jarabe.FarmaciasConExistencia));
        Assert.Single(jarabe.PrincipiosActivos);
    }

    [Fact]
    public async Task En_todo_el_pais_cuenta_todas_las_farmacias_y_no_esta_agotado()
    {
        var e = await Preparar();

        var pais = await Buscar(e.Consultado, null);

        Assert.False(pais.Agotado);
        Assert.Equal(1, pais.FarmaciasConExistencia);
        Assert.Equal(2, pais.Items.Single(a => a.Id == e.Jarabe).FarmaciasConExistencia);

        // La ficha del medicamento muestra las mismas, contando todo el país
        await using var db = bd.CrearContexto();
        var ficha = await new ObtenerProductoHandler(db, new RelojFijo(Ahora))
            .Handle(new ObtenerProductoQuery(e.Consultado), default);
        Assert.Equal(pais.Items.Select(a => a.Id), ficha.Alternativas.Select(a => a.Id));
    }

    [Fact]
    public async Task Un_producto_retirado_no_se_consulta() =>
        await Assert.ThrowsAsync<NoEncontradoException>(async () => await Buscar((await Preparar()).Retirado, null));
}
