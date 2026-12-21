using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class PopularesTests(BaseDatosFixture bd)
{
    private async Task<IReadOnlyList<ProductoResumenDto>> Populares(DateTimeOffset cuando, int limite = 8)
    {
        await using var db = bd.CrearContexto();
        return await new ProductosPopularesHandler(db, new RelojFijo(cuando))
            .Handle(new ProductosPopularesQuery(limite), default);
    }

    private async Task<(Guid A, Guid B)> DosProductos()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();
        var categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento };
        Producto Nuevo(string sufijo) => new()
        {
            Codigo = $"P-{s}{sufijo}",
            Nombre = $"Producto {s}{sufijo}",
            Tipo = TipoProducto.Medicamento,
            Categoria = categoria,
            Activo = true,
        };
        var a = Nuevo("a");
        var b = Nuevo("b");
        db.AddRange(categoria, a, b);
        await db.SaveChangesAsync();
        return (a.Id, b.Id);
    }

    [Fact]
    public async Task Primero_lo_mas_consultado_en_los_ultimos_30_dias()
    {
        var (a, b) = await DosProductos();
        // Una fecha propia de esta ejecución, lejos de las demás pruebas y de ejecuciones anteriores
        var marca = new DateTime(2200, 1, 1, 12, 0, 0, DateTimeKind.Utc).AddDays(Random.Shared.Next(0, 5000) * 70);
        var ids = new List<Guid>();
        try
        {
            await using (var db = bd.CrearContexto())
            {
                BusquedaRegistro Consulta(Guid producto) =>
                    new() { ProductoId = producto, TextoConsulta = "prueba", Resultados = 1 };
                var filas = new[] { Consulta(b), Consulta(b), Consulta(b), Consulta(a) };
                db.BusquedasRegistro.AddRange(filas);
                await db.SaveChangesAsync();
                ids = filas.Select(f => f.Id).ToList();
                await db.BusquedasRegistro.Where(f => ids.Contains(f.Id))
                    .ExecuteUpdateAsync(u => u.SetProperty(f => f.CreadoEn, marca));
            }

            var populares = await Populares(new DateTimeOffset(marca.AddDays(2)));
            Assert.Equal([b, a], populares.Take(2).Select(p => p.Id));

            // Pasado el mes ya no cuentan: «b» deja de adelantar a «a», que por nombre va antes. Puede que ninguno
            // aparezca, si hay productos que están en más farmacias
            var despues = (await Populares(new DateTimeOffset(marca.AddDays(45)), limite: 24))
                .Select(p => p.Id).ToList();
            var posicionA = despues.IndexOf(a);
            var posicionB = despues.IndexOf(b);
            Assert.True(posicionB == -1 || (posicionA != -1 && posicionA < posicionB));
        }
        finally
        {
            await using var db = bd.CrearContexto();
            await db.BusquedasRegistro.Where(f => ids.Contains(f.Id)).ExecuteDeleteAsync();
        }
    }

    [Fact]
    public async Task Sin_consultas_se_completa_con_lo_que_hay_en_mas_farmacias()
    {
        var populares = await Populares(new DateTimeOffset(2040, 1, 1, 0, 0, 0, TimeSpan.Zero), limite: 5);

        Assert.Equal(5, populares.Count);
        Assert.Equal(
            populares.Select(p => p.FarmaciasConExistencia).OrderDescending(),
            populares.Select(p => p.FarmaciasConExistencia));
    }

    [Fact]
    public async Task Cada_consulta_de_disponibilidad_cuenta_una_vez()
    {
        var (a, _) = await DosProductos();
        async Task Consultar(int pagina)
        {
            await using var db = bd.CrearContexto();
            await new BuscarDisponibilidadHandler(db, TimeProvider.System).Handle(
                new BuscarDisponibilidadQuery(a, null, null, null, null, false, false, null, pagina, 5), default);
        }

        await Consultar(1);
        await Consultar(2);

        await using var lectura = bd.CrearContexto();
        var registro = Assert.Single(await lectura.BusquedasRegistro.Where(r => r.ProductoId == a).ToListAsync());
        Assert.True(registro.SinDisponibilidad);
        Assert.Null(registro.UsuarioId);
    }
}
