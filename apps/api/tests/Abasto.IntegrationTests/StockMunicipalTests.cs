using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Supervision;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class StockMunicipalTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Hoy = new(2026, 12, 1);
    private static readonly Guid Mio = TerritorioSeed.Municipios()[3].Id;
    private static readonly Guid Ajeno = TerritorioSeed.Municipios()[4].Id;

    private sealed record Escenario(Guid Farmacia, Guid Cerrada, Guid Ajena, Guid Producto, Guid Retirado, UsuarioFalso Supervisor);

    private async Task<Escenario> Preparar()
    {
        // La letra evita que un código al azar se confunda con los de la siembra, como F-001
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();

        Farmacia NuevaFarmacia(string sufijo, Guid municipioId, EstadoUnidad estado = EstadoUnidad.Activa) => new()
        {
            Codigo = $"F-{s}{sufijo}",
            Nombre = $"Farmacia {s}{sufijo}",
            Direccion = "Calle 1",
            MunicipioId = municipioId,
            Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = estado,
        };
        var categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento };
        Producto NuevoProducto(string sufijo, bool activo) => new()
        {
            Codigo = $"P-{s}{sufijo}",
            Nombre = $"Producto {s}{sufijo}",
            Tipo = TipoProducto.Medicamento,
            Categoria = categoria,
            Activo = activo,
        };
        Inventario Existencia(Farmacia farmacia, Producto producto, decimal vigente, decimal vencida, int horas) => new()
        {
            FarmaciaId = farmacia.Id,
            ProductoId = producto.Id,
            Cantidad = vigente + vencida,
            Minimo = 10,
            Maximo = 100,
            // Lo guardado está atrasado a propósito: lo que se muestra se calcula al leer
            EstadoDisponibilidad = EstadoDisponibilidad.Disponible,
            NivelConfianza = NivelConfianza.Verificada,
            UltimaActualizacionEn = Ahora.UtcDateTime.AddHours(-horas),
            Lotes =
            [
                new LoteInventario { Codigo = "A", Cantidad = vigente, FechaVencimiento = Hoy.AddYears(1) },
                new LoteInventario { Codigo = "B", Cantidad = vencida, FechaVencimiento = Hoy.AddDays(-1) },
            ],
        };

        var farmacia = NuevaFarmacia("a", Mio);
        var cerrada = NuevaFarmacia("b", Mio, EstadoUnidad.CerradaTemporalmente);
        var ajena = NuevaFarmacia("c", Ajeno);
        var producto = NuevoProducto("a", true);
        var retirado = NuevoProducto("b", false);
        var supervisor = new Usuario
        {
            Correo = $"supervisor-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Marta",
            Apellidos = "León",
            Rol = RolUsuario.SupervisorMunicipal,
            Estado = EstadoUsuario.Activo,
            MunicipioId = Mio,
        };
        db.AddRange(farmacia, cerrada, ajena, categoria, producto, retirado, supervisor);
        db.AddRange(
            Existencia(farmacia, producto, 8, 30, 300), Existencia(farmacia, retirado, 0, 0, 1),
            Existencia(cerrada, producto, 50, 0, 1), Existencia(ajena, producto, 70, 0, 1));
        await db.SaveChangesAsync();
        return new Escenario(farmacia.Id, cerrada.Id, ajena.Id, producto.Id, retirado.Id,
            new UsuarioFalso { Id = supervisor.Id, Rol = RolUsuario.SupervisorMunicipal, MunicipioId = Mio });
    }

    private async Task<StockMunicipalDto> Consultar(UsuarioFalso usuario)
    {
        await using var db = bd.CrearContexto();
        return await new ObtenerStockMunicipalHandler(
                db, new AlcanceService(usuario, db), usuario, new RelojFijo(Ahora))
            .Handle(new ObtenerStockMunicipalQuery(), default);
    }

    private async Task<ExistenciaMunicipalDto> Ajustar(
        UsuarioFalso usuario, Guid farmaciaId, Guid productoId, decimal? minimo, decimal? maximo)
    {
        var comando = new AjustarLimitesCommand(farmaciaId, productoId, new AjustarLimitesRequest(minimo, maximo));
        await new AjustarLimitesValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new AjustarLimitesHandler(
            db, new AlcanceService(usuario, db), usuario, new RelojFijo(Ahora)).Handle(comando, default);
    }

    private static UsuarioFalso Supervisor(Guid municipioId) =>
        new() { Rol = RolUsuario.SupervisorMunicipal, MunicipioId = municipioId };

    [Fact]
    public async Task El_supervisor_ve_todas_las_farmacias_de_su_municipio_y_ninguna_de_otro()
    {
        var e = await Preparar();

        var stock = await Consultar(Supervisor(Mio));

        await using var db = bd.CrearContexto();
        var delMunicipio = await db.Farmacias.Where(f => f.MunicipioId == Mio).Select(f => f.Id).ToListAsync();
        Assert.Equal(delMunicipio.Order(), stock.Farmacias.Select(f => f.Id).Order());
        Assert.Contains(stock.Farmacias, f => f.Id == e.Cerrada && f.Estado == EstadoUnidad.CerradaTemporalmente);
        Assert.Equal(
            new[] { e.Farmacia, e.Cerrada }.Order(),
            stock.Existencias.Where(x => x.ProductoId == e.Producto).Select(x => x.FarmaciaId).Order());
        Assert.All(stock.Existencias, x => Assert.Contains(x.FarmaciaId, delMunicipio));

        var otro = await Consultar(Supervisor(Ajeno));
        Assert.Equal([e.Ajena], otro.Existencias.Where(x => x.ProductoId == e.Producto).Select(x => x.FarmaciaId));
        Assert.NotEqual(stock.Municipio, otro.Municipio);
    }

    [Fact]
    public async Task El_estado_se_calcula_al_leer_y_no_cuenta_lo_vencido()
    {
        var e = await Preparar();

        var fila = (await Consultar(Supervisor(Mio))).Existencias
            .Single(x => x.FarmaciaId == e.Farmacia && x.ProductoId == e.Producto);

        Assert.Equal((38m, 30m), (fila.Cantidad, fila.CantidadVencida));
        Assert.Equal(EstadoDisponibilidad.BajoStock, fila.EstadoDisponibilidad);
        Assert.Equal(NivelConfianza.Desactualizada, fila.NivelConfianza);
    }

    [Fact]
    public async Task Un_producto_retirado_y_agotado_no_aparece()
    {
        var e = await Preparar();

        var stock = await Consultar(Supervisor(Mio));

        Assert.Contains(stock.Productos, p => p.Id == e.Producto);
        Assert.DoesNotContain(stock.Productos, p => p.Id == e.Retirado);
        Assert.DoesNotContain(stock.Existencias, x => x.ProductoId == e.Retirado);
    }

    [Fact]
    public async Task Un_minimo_nuevo_recalcula_el_estado_sin_renovar_la_fecha_del_dato()
    {
        var e = await Preparar();
        ExistenciaMunicipalDto Fila(StockMunicipalDto stock) =>
            stock.Existencias.Single(x => x.FarmaciaId == e.Farmacia && x.ProductoId == e.Producto);
        var antes = Fila(await Consultar(Supervisor(Mio)));
        Assert.Equal(EstadoDisponibilidad.BajoStock, antes.EstadoDisponibilidad);

        // Hay 8 que se pueden entregar: los 30 vencidos no cuentan
        var ajustada = await Ajustar(e.Supervisor, e.Farmacia, e.Producto, 5, 60);

        Assert.Equal(
            antes with { Minimo = 5, Maximo = 60, EstadoDisponibilidad = EstadoDisponibilidad.Disponible }, ajustada);
        Assert.Equal(ajustada, Fila(await Consultar(Supervisor(Mio))));

        // Solo cambia en esa farmacia, y queda quién puso qué
        await using var db = bd.CrearContexto();
        Assert.Equal(10, (await db.Inventarios.SingleAsync(
            i => i.FarmaciaId == e.Cerrada && i.ProductoId == e.Producto)).Minimo);
        var inventario = await db.Inventarios.SingleAsync(
            i => i.FarmaciaId == e.Farmacia && i.ProductoId == e.Producto);
        Assert.Equal(EstadoDisponibilidad.Disponible, inventario.EstadoDisponibilidad);
        var registro = await db.AuditLogs.SingleAsync(a => a.EntidadId == inventario.Id);
        Assert.Equal("INVENTARIO_LIMITES", registro.Accion);
        Assert.Contains("10", registro.DatosAnteriores);
        Assert.Contains("60", registro.DatosNuevos);
    }

    [Fact]
    public async Task Los_limites_se_pueden_quitar_y_guardar_lo_mismo_no_deja_rastro()
    {
        var e = await Preparar();

        var sinLimites = await Ajustar(e.Supervisor, e.Farmacia, e.Producto, null, null);
        await Ajustar(e.Supervisor, e.Farmacia, e.Producto, null, null);

        Assert.Null(sinLimites.Minimo);
        Assert.Equal(EstadoDisponibilidad.Disponible, sinLimites.EstadoDisponibilidad);
        await using var db = bd.CrearContexto();
        Assert.Equal(1, await db.AuditLogs.CountAsync(a => db.Inventarios.Any(
            i => i.Id == a.EntidadId && i.FarmaciaId == e.Farmacia && i.ProductoId == e.Producto)));
    }

    [Theory]
    [InlineData(-1, 10, "minimo")]
    [InlineData(0, 10, "minimo")]
    [InlineData(null, 0, "maximo")]
    [InlineData(10, 10, "maximo")]
    [InlineData(20, 10, "maximo")]
    public async Task Los_limites_sin_sentido_se_rechazan(int? minimo, int? maximo, string campo) =>
        Assert.Contains(
            (await Assert.ThrowsAsync<ValidationException>(() =>
                Ajustar(Supervisor(Mio), Guid.NewGuid(), Guid.NewGuid(), minimo, maximo))).Errors,
            error => error.PropertyName == campo);

    [Fact]
    public async Task Los_limites_solo_los_ajusta_el_supervisor_de_ese_municipio()
    {
        var e = await Preparar();

        foreach (var usuario in new[]
        {
            Supervisor(Ajeno),
            new UsuarioFalso { Rol = RolUsuario.PersonalFarmacia, FarmaciaId = e.Farmacia },
            new UsuarioFalso { Rol = RolUsuario.Administrador },
        })
            await Assert.ThrowsAsync<ProhibidoException>(() => Ajustar(usuario, e.Farmacia, e.Producto, 5, 60));

        await Assert.ThrowsAsync<NoEncontradoException>(() =>
            Ajustar(e.Supervisor, e.Cerrada, e.Retirado, 5, 60));
    }

    [Theory]
    [InlineData(RolUsuario.PersonalFarmacia)]
    [InlineData(RolUsuario.PersonalAlmacen)]
    [InlineData(RolUsuario.Administrador)]
    [InlineData(RolUsuario.Ciudadano)]
    public async Task Los_demas_roles_no_lo_consultan(RolUsuario rol) =>
        await Assert.ThrowsAsync<ProhibidoException>(() =>
            Consultar(new UsuarioFalso { Rol = rol, MunicipioId = Mio }));
}
