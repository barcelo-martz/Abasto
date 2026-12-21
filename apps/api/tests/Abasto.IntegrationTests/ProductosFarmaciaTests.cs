using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class ProductosFarmaciaTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Hoy = new(2026, 12, 1);

    [Fact]
    public async Task Lista_lo_que_se_puede_entregar_con_su_estado_y_sin_agotados_vencidos_ni_retirados()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using (var db = bd.CrearContexto())
        {
            var farmacia = new Farmacia
            {
                Codigo = $"F-{s}",
                Nombre = $"Farmacia {s}",
                Direccion = "Calle 1",
                MunicipioId = TerritorioSeed.Municipios()[12].Id,
                Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
                TipoPropiedad = TipoPropiedadFarmacia.Estatal,
                Estado = EstadoUnidad.Activa,
            };
            var categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento };
            Producto Producto(string sufijo, bool activo = true) => new()
            {
                Codigo = $"P-{s}{sufijo}",
                Nombre = $"Producto {s}{sufijo}",
                Tipo = TipoProducto.Medicamento,
                Categoria = categoria,
                Activo = activo,
            };
            Inventario Hay(Producto producto, decimal cantidad, int dias = 300, decimal? minimo = null, int horas = 1) => new()
            {
                FarmaciaId = farmacia.Id,
                ProductoId = producto.Id,
                Cantidad = cantidad,
                Minimo = minimo,
                UltimaActualizacionEn = Ahora.UtcDateTime.AddHours(-horas),
                Lotes = [new LoteInventario { Codigo = "L", Cantidad = cantidad, FechaVencimiento = Hoy.AddDays(dias) }],
            };
            var mucho = Producto("a");
            var poco = Producto("b");
            var agotado = Producto("c");
            var vencido = Producto("d");
            var retirado = Producto("e", activo: false);
            db.AddRange(farmacia, categoria, mucho, poco, agotado, vencido, retirado,
                Hay(mucho, 50, horas: 300), Hay(poco, 4, minimo: 10), Hay(agotado, 0), Hay(vencido, 9, dias: -1),
                Hay(retirado, 9));
            await db.SaveChangesAsync();

            await using var lectura = bd.CrearContexto();
            var lista = await new ListarProductosFarmaciaHandler(lectura, new RelojFijo(Ahora))
                .Handle(new ListarProductosFarmaciaQuery(farmacia.Id), default);

            Assert.Equal([mucho.Id, poco.Id], lista.Select(p => p.ProductoId));
            Assert.Equal((50m, EstadoDisponibilidad.Disponible, NivelConfianza.Desactualizada),
                (lista[0].Disponible, lista[0].EstadoDisponibilidad, lista[0].NivelConfianza));
            Assert.Equal((4m, EstadoDisponibilidad.BajoStock, NivelConfianza.Verificada),
                (lista[1].Disponible, lista[1].EstadoDisponibilidad, lista[1].NivelConfianza));

            // En el portal, «solo con existencia» deja fuera las farmacias que no lo tienen o no informan
            async Task<List<Guid>> Farmacias(Guid producto, bool solo) =>
                (await new BuscarDisponibilidadHandler(lectura, new RelojFijo(Ahora)).Handle(
                    new BuscarDisponibilidadQuery(producto, farmacia.MunicipioId, null, null, null, false, false,
                        null, 1, 100, solo), default)).Items.Select(i => i.FarmaciaId).ToList();
            Assert.Equal([farmacia.Id], await Farmacias(mucho.Id, true));
            Assert.Empty(await Farmacias(agotado.Id, true));
            Assert.Contains(farmacia.Id, await Farmacias(agotado.Id, false));
        }
    }

    [Fact]
    public async Task Una_farmacia_que_no_existe_da_no_encontrado()
    {
        await using var db = bd.CrearContexto();
        await Assert.ThrowsAsync<NoEncontradoException>(() => new ListarProductosFarmaciaHandler(db, new RelojFijo(Ahora))
            .Handle(new ListarProductosFarmaciaQuery(Guid.NewGuid()), default));
    }
}
