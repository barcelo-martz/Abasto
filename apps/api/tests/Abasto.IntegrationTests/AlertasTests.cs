using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Alertas;
using Abasto.Application.Features.Existencias;
using Abasto.Application.Features.Supervision;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class AlertasTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Hoy = new(2026, 12, 1);
    private static readonly Guid Mio = TerritorioSeed.Municipios()[5].Id;
    private static readonly Guid Ajeno = TerritorioSeed.Municipios()[6].Id;

    private sealed record Escenario(
        Guid Farmacia, Guid Producto, Guid Lote, UsuarioFalso Personal, UsuarioFalso Supervisor);

    /// <summary>Una farmacia con 20 de un producto cuyo mínimo es 10.</summary>
    private async Task<Escenario> Preparar()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();

        var farmacia = new Farmacia
        {
            Codigo = $"F-{s}",
            Nombre = $"Farmacia {s}",
            Direccion = "Calle 1",
            MunicipioId = Mio,
            Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = EstadoUnidad.Activa,
        };
        var producto = new Producto
        {
            Codigo = $"P-{s}",
            Nombre = $"Producto {s}",
            Tipo = TipoProducto.Medicamento,
            Categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento },
            Activo = true,
        };
        var lote = new LoteInventario { Codigo = "A", Cantidad = 20, FechaVencimiento = Hoy.AddDays(60) };
        Usuario Cuenta(string nombre, RolUsuario rol) => new()
        {
            Correo = $"{nombre}-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Marta",
            Apellidos = "León",
            Rol = rol,
            Estado = EstadoUsuario.Activo,
            MunicipioId = rol == RolUsuario.SupervisorMunicipal ? Mio : null,
            FarmaciaId = rol == RolUsuario.PersonalFarmacia ? farmacia.Id : null,
        };
        var personal = Cuenta("personal", RolUsuario.PersonalFarmacia);
        var supervisor = Cuenta("supervisor", RolUsuario.SupervisorMunicipal);
        db.AddRange(farmacia, producto, personal, supervisor, new Inventario
        {
            FarmaciaId = farmacia.Id,
            ProductoId = producto.Id,
            Cantidad = 20,
            Minimo = 10,
            UltimaActualizacionEn = Ahora.UtcDateTime,
            Lotes = [lote],
        });
        await db.SaveChangesAsync();
        return new Escenario(farmacia.Id, producto.Id, lote.Id,
            new UsuarioFalso { Id = personal.Id, Rol = RolUsuario.PersonalFarmacia, FarmaciaId = farmacia.Id },
            new UsuarioFalso { Id = supervisor.Id, Rol = RolUsuario.SupervisorMunicipal, MunicipioId = Mio });
    }

    private async Task Mover(Escenario e, TipoMovimiento tipo, decimal cantidad)
    {
        await using var db = bd.CrearContexto();
        await new RegistrarMovimientoHandler(db, new AlcanceService(e.Personal, db), e.Personal, new RelojFijo(Ahora))
            .Handle(new RegistrarMovimientoCommand(Unidad.Farmacia(e.Farmacia), new RegistrarMovimientoRequest(
                Guid.NewGuid(), e.Producto, tipo, cantidad, e.Lote, Motivo: "Prueba")), default);
    }

    private async Task<List<AlertaDto>> Listar(UsuarioFalso usuario, Escenario e)
    {
        await using var db = bd.CrearContexto();
        var alertas = await new ListarAlertasHandler(
                db, new AlcanceService(usuario, db), usuario, new RelojFijo(Ahora))
            .Handle(new ListarAlertasQuery(), default);
        return alertas.Where(a => a.FarmaciaId == e.Farmacia).ToList();
    }

    private async Task MarcarVista(UsuarioFalso usuario, Guid id)
    {
        await using var db = bd.CrearContexto();
        await new MarcarAlertasVistasHandler(db, new AlcanceService(usuario, db), usuario, new RelojFijo(Ahora))
            .Handle(new MarcarAlertasVistasCommand([id]), default);
    }

    private async Task Revisar(DateTimeOffset cuando)
    {
        await using var db = bd.CrearContexto();
        await new RevisarAlertasHandler(db, new RelojFijo(cuando)).Handle(new RevisarAlertasCommand(), default);
    }

    [Fact]
    public async Task Al_llegar_al_minimo_aparece_una_alerta_y_no_se_repite()
    {
        var e = await Preparar();

        await Mover(e, TipoMovimiento.SalidaDispensacion, 9);
        Assert.Empty(await Listar(e.Supervisor, e));

        await Mover(e, TipoMovimiento.SalidaDispensacion, 1);
        var alerta = Assert.Single(await Listar(e.Supervisor, e));
        Assert.Equal((TipoAlerta.MinimoAlcanzado, 10m, 10m, false),
            (alerta.Tipo, alerta.Disponible, alerta.Minimo, alerta.Vista));

        await Mover(e, TipoMovimiento.SalidaDispensacion, 3);
        var misma = Assert.Single(await Listar(e.Supervisor, e));
        Assert.Equal((alerta.Id, 7m), (misma.Id, misma.Disponible));
    }

    [Fact]
    public async Task Al_agotarse_avisa_de_nuevo_aunque_la_anterior_ya_se_viera()
    {
        var e = await Preparar();
        await Mover(e, TipoMovimiento.SalidaDispensacion, 12);
        var minimo = Assert.Single(await Listar(e.Supervisor, e));
        await MarcarVista(e.Supervisor, minimo.Id);
        Assert.True(Assert.Single(await Listar(e.Supervisor, e)).Vista);

        await Mover(e, TipoMovimiento.SalidaDispensacion, 8);

        var agotado = Assert.Single(await Listar(e.Supervisor, e));
        Assert.Equal((TipoAlerta.Agotado, 0m, false), (agotado.Tipo, agotado.Disponible, agotado.Vista));
    }

    [Fact]
    public async Task Al_reponer_se_resuelve_y_queda_en_el_historial()
    {
        var e = await Preparar();
        await Mover(e, TipoMovimiento.SalidaDispensacion, 20);

        await Mover(e, TipoMovimiento.AjustePositivo, 15);

        Assert.Empty(await Listar(e.Supervisor, e));
        await using var db = bd.CrearContexto();
        var alerta = await db.AlertasTempranas.SingleAsync(a => a.FarmaciaId == e.Farmacia);
        Assert.Equal(EstadoAlerta.Resuelta, alerta.Estado);
        Assert.NotNull(alerta.ResueltaEn);
    }

    [Fact]
    public async Task Cambiar_el_minimo_abre_y_resuelve_alertas()
    {
        var e = await Preparar();
        async Task Ajustar(decimal minimo)
        {
            await using var db = bd.CrearContexto();
            await new AjustarLimitesHandler(
                    db, new AlcanceService(e.Supervisor, db), e.Supervisor, new RelojFijo(Ahora))
                .Handle(new AjustarLimitesCommand(
                    e.Farmacia, e.Producto, new AjustarLimitesRequest(minimo, null)), default);
        }

        await Ajustar(25);
        Assert.Equal(TipoAlerta.MinimoAlcanzado, Assert.Single(await Listar(e.Supervisor, e)).Tipo);

        await Ajustar(5);
        Assert.Empty(await Listar(e.Supervisor, e));
    }

    [Fact]
    public async Task La_revision_avisa_de_lo_que_vence_sin_que_nadie_registre_nada()
    {
        var e = await Preparar();

        await Revisar(Ahora);
        Assert.Empty(await Listar(e.Supervisor, e));

        await Revisar(Ahora.AddDays(61));
        await Revisar(Ahora.AddDays(61));
        Assert.Equal(TipoAlerta.Agotado, Assert.Single(await Listar(e.Supervisor, e)).Tipo);

        // Retirado del catálogo, ya no hay que reponerlo
        await using (var db = bd.CrearContexto())
            await db.Productos.Where(p => p.Id == e.Producto)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Activo, false));
        await Revisar(Ahora.AddDays(61));
        Assert.Empty(await Listar(e.Supervisor, e));
    }

    [Fact]
    public async Task Solo_las_ve_y_las_marca_el_supervisor_de_ese_municipio()
    {
        var e = await Preparar();
        await Mover(e, TipoMovimiento.SalidaDispensacion, 20);
        var alerta = Assert.Single(await Listar(e.Supervisor, e));

        var vecino = new UsuarioFalso { Rol = RolUsuario.SupervisorMunicipal, MunicipioId = Ajeno };
        Assert.Empty(await Listar(vecino, e));
        await MarcarVista(vecino, alerta.Id);
        Assert.False(Assert.Single(await Listar(e.Supervisor, e)).Vista);

        foreach (var usuario in new[] { e.Personal, new UsuarioFalso { Rol = RolUsuario.Administrador } })
        {
            await Assert.ThrowsAsync<ProhibidoException>(() => Listar(usuario, e));
            await Assert.ThrowsAsync<ProhibidoException>(() => MarcarVista(usuario, alerta.Id));
        }
    }
}
