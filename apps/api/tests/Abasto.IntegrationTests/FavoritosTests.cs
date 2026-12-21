using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Cuenta;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class FavoritosTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);

    private sealed record Escenario(UsuarioFalso Ciudadano, Guid Producto, Guid Retirado, Guid Farmacia);

    private async Task<Escenario> Preparar()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();
        var categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento };
        Producto Producto(string sufijo, bool activo) => new()
        {
            Codigo = $"P-{s}{sufijo}",
            Nombre = $"Producto {s}{sufijo}",
            Tipo = TipoProducto.Medicamento,
            Categoria = categoria,
            Activo = activo,
        };
        var producto = Producto("a", true);
        var retirado = Producto("b", false);
        var farmacia = new Farmacia
        {
            Codigo = $"F-{s}",
            Nombre = $"Farmacia {s}",
            Direccion = "Calle 1",
            MunicipioId = TerritorioSeed.Municipios()[13].Id,
            Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = EstadoUnidad.Activa,
        };
        var ciudadano = new Usuario
        {
            Correo = $"ciudadano-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Elena",
            Apellidos = "Ruiz",
            Rol = RolUsuario.Ciudadano,
            Estado = EstadoUsuario.Activo,
        };
        db.AddRange(categoria, producto, retirado, farmacia, ciudadano, new Inventario
        {
            FarmaciaId = farmacia.Id,
            ProductoId = producto.Id,
            Cantidad = 10,
            UltimaActualizacionEn = Ahora.UtcDateTime,
            Lotes = [new LoteInventario { Codigo = "L", Cantidad = 10, FechaVencimiento = new DateOnly(2028, 1, 1) }],
        });
        await db.SaveChangesAsync();
        return new Escenario(new UsuarioFalso { Id = ciudadano.Id, Rol = RolUsuario.Ciudadano },
            producto.Id, retirado.Id, farmacia.Id);
    }

    private async Task Cambiar(UsuarioFalso usuario, TipoFavorito tipo, Guid id, bool guardar)
    {
        await using var db = bd.CrearContexto();
        await new CambiarFavoritoHandler(db, usuario).Handle(new CambiarFavoritoCommand(tipo, id, guardar), default);
    }

    private async Task<FavoritosDto> Listar(UsuarioFalso usuario)
    {
        await using var db = bd.CrearContexto();
        return await new ListarFavoritosHandler(db, usuario, new RelojFijo(Ahora))
            .Handle(new ListarFavoritosQuery(), default);
    }

    [Fact]
    public async Task Guardar_dos_veces_no_duplica_y_quitar_lo_retira()
    {
        var e = await Preparar();

        await Cambiar(e.Ciudadano, TipoFavorito.Producto, e.Producto, true);
        await Cambiar(e.Ciudadano, TipoFavorito.Producto, e.Producto, true);
        await Cambiar(e.Ciudadano, TipoFavorito.Farmacia, e.Farmacia, true);

        var favoritos = await Listar(e.Ciudadano);
        var medicamento = Assert.Single(favoritos.Medicamentos);
        Assert.Equal((e.Producto, 1), (medicamento.ProductoId, medicamento.FarmaciasConExistencia));
        Assert.Equal(e.Farmacia, Assert.Single(favoritos.Farmacias).FarmaciaId);

        await Cambiar(e.Ciudadano, TipoFavorito.Producto, e.Producto, false);
        await Cambiar(e.Ciudadano, TipoFavorito.Producto, e.Producto, false);
        Assert.Empty((await Listar(e.Ciudadano)).Medicamentos);
    }

    [Fact]
    public async Task Lo_retirado_no_se_muestra_y_lo_que_no_existe_no_se_guarda()
    {
        var e = await Preparar();
        await Assert.ThrowsAsync<NoEncontradoException>(() =>
            Cambiar(e.Ciudadano, TipoFavorito.Producto, e.Retirado, true));
        await Assert.ThrowsAsync<NoEncontradoException>(() =>
            Cambiar(e.Ciudadano, TipoFavorito.Farmacia, Guid.NewGuid(), true));

        // Uno guardado cuando aún estaba en el catálogo deja de verse al retirarlo
        await using (var db = bd.CrearContexto())
        {
            db.Favoritos.Add(new Favorito
            {
                UsuarioId = e.Ciudadano.Id!.Value, Tipo = TipoFavorito.Producto, ProductoId = e.Retirado,
            });
            await db.SaveChangesAsync();
        }

        Assert.Empty((await Listar(e.Ciudadano)).Medicamentos);
    }

    [Fact]
    public async Task Son_solo_de_los_ciudadanos()
    {
        var e = await Preparar();
        var personal = new UsuarioFalso { Rol = RolUsuario.PersonalFarmacia };

        await Assert.ThrowsAsync<ProhibidoException>(() => Listar(personal));
        await Assert.ThrowsAsync<ProhibidoException>(() =>
            Cambiar(personal, TipoFavorito.Producto, e.Producto, true));
        await using var db = bd.CrearContexto();
        Assert.False(await db.Favoritos.AnyAsync(f => f.ProductoId == e.Producto));
    }
}
