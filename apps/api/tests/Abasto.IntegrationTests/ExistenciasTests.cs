using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

internal sealed class RelojFijo(DateTimeOffset instante) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => instante;
}

[Collection(BaseDatosColeccion.Nombre)]
public class ExistenciasTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Hoy = new(2026, 12, 1);

    private sealed record Escenario(UsuarioFalso Usuario, Guid FarmaciaId, Guid OtraFarmaciaId, Guid ProductoId);

    private async Task<Escenario> Preparar(TipoProducto tipo = TipoProducto.Medicamento)
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();

        Farmacia Nueva(string sufijo) => new()
        {
            Codigo = $"F-{s}{sufijo}",
            Nombre = $"Farmacia {s}{sufijo}",
            Direccion = "Calle 1",
            MunicipioId = TerritorioSeed.Municipios()[0].Id,
            Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = EstadoUnidad.Activa,
        };
        var farmacia = Nueva("a");
        var otra = Nueva("b");
        var categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = tipo };
        var producto = new Producto
        {
            Codigo = $"P-{s}",
            Nombre = $"Producto {s}",
            Tipo = tipo,
            Categoria = categoria,
            Activo = true,
        };
        var usuario = new Usuario
        {
            Correo = $"existencias-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Luisa",
            Apellidos = "Gómez",
            Rol = RolUsuario.PersonalFarmacia,
            Estado = EstadoUsuario.Activo,
            FarmaciaId = farmacia.Id,
        };
        db.AddRange(farmacia, otra, categoria, producto, usuario);
        await db.SaveChangesAsync();

        return new Escenario(
            new UsuarioFalso { Id = usuario.Id, Rol = RolUsuario.PersonalFarmacia, FarmaciaId = farmacia.Id },
            farmacia.Id, otra.Id, producto.Id);
    }

    private async Task<RenglonInventarioDto> Mover(
        Escenario e, RegistrarMovimientoRequest datos, DateTimeOffset? cuando = null, Guid? farmaciaId = null)
    {
        var comando = new RegistrarMovimientoCommand(Unidad.Farmacia(farmaciaId ?? e.FarmaciaId), datos);
        await new RegistrarMovimientoValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new RegistrarMovimientoHandler(
            db, new AlcanceService(e.Usuario, db), e.Usuario, new RelojFijo(cuando ?? Ahora)).Handle(comando, default);
    }

    private Task<RenglonInventarioDto> Cargar(
        Escenario e, decimal cantidad, string lote = "L1", DateOnly? vence = null, DateTimeOffset? cuando = null,
        TipoMovimiento tipo = TipoMovimiento.CargaInicial) =>
        Mover(e, new RegistrarMovimientoRequest(
            Guid.NewGuid(), e.ProductoId, tipo, cantidad, CodigoLote: lote,
            FechaVencimiento: vence ?? Hoy.AddYears(1), PrecioUnitario: 5, Ubicacion: "Estante A-01"), cuando);

    private Task<RenglonInventarioDto> Sacar(
        Escenario e, Guid loteId, decimal cantidad, TipoMovimiento tipo = TipoMovimiento.SalidaDispensacion,
        string? motivo = null, Guid? idCliente = null, DateTimeOffset? cuando = null) =>
        Mover(e, new RegistrarMovimientoRequest(
            idCliente ?? Guid.NewGuid(), e.ProductoId, tipo, cantidad, loteId, Motivo: motivo), cuando);

    private async Task<IReadOnlyList<RenglonInventarioDto>> Contar(Escenario e, ConfirmarConteoRequest datos)
    {
        var comando = new ConfirmarConteoCommand(Unidad.Farmacia(e.FarmaciaId), datos);
        await new ConfirmarConteoValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new ConfirmarConteoHandler(
            db, new AlcanceService(e.Usuario, db), e.Usuario, new RelojFijo(Ahora)).Handle(comando, default);
    }

    private async Task<DisponibilidadFarmaciaDto> VerComoCiudadano(Escenario e, DateTimeOffset cuando)
    {
        await using var db = bd.CrearContexto();
        var pagina = await new BuscarDisponibilidadHandler(db, new RelojFijo(cuando)).Handle(
            new BuscarDisponibilidadQuery(e.ProductoId, null, null, null, null, true, false, null, 1, 100), default);
        return Assert.Single(pagina.Items);
    }

    private async Task<int> ResultadosVerificados(Escenario e, DateTimeOffset cuando)
    {
        await using var db = bd.CrearContexto();
        return (await new BuscarDisponibilidadHandler(db, new RelojFijo(cuando)).Handle(
            new BuscarDisponibilidadQuery(e.ProductoId, null, null, null, null, true, false, null, 1, 100),
            default)).Total;
    }

    [Fact]
    public async Task Bajar_del_minimo_marca_poca_existencia_con_la_fecha_al_dia()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 12, cuando: Ahora.AddDays(-5));
        await using (var db = bd.CrearContexto())
            await db.Inventarios.Where(i => i.Id == inicial.Id)
                .ExecuteUpdateAsync(u => u.SetProperty(i => i.Minimo, 10m));

        var renglon = await Sacar(e, inicial.Lotes[0].Id, 8);

        Assert.Equal(4, renglon.Cantidad);
        Assert.Equal(EstadoDisponibilidad.BajoStock, renglon.EstadoDisponibilidad);
        Assert.Equal(NivelConfianza.Verificada, renglon.NivelConfianza);
        Assert.Equal(Ahora.UtcDateTime, renglon.UltimaActualizacionEn);

        await using var lectura = bd.CrearContexto();
        var guardado = await lectura.Inventarios.SingleAsync(i => i.Id == inicial.Id);
        Assert.Equal(4, guardado.Cantidad);
        Assert.Equal(EstadoDisponibilidad.BajoStock, guardado.EstadoDisponibilidad);
        Assert.Equal(e.Usuario.Id, guardado.ActualizadoPorId);
    }

    [Fact]
    public async Task Los_lotes_se_suman_y_se_ordenan_por_vencimiento()
    {
        var e = await Preparar();
        await Cargar(e, 10, "tardío", Hoy.AddYears(2));
        await Cargar(e, 4, "pronto", Hoy.AddDays(10), tipo: TipoMovimiento.EntradaDistribucion);
        var renglon = await Cargar(e, 1, " Pronto ", Hoy.AddDays(10), tipo: TipoMovimiento.EntradaDistribucion);

        Assert.Equal(15, renglon.Cantidad);
        Assert.Equal("Estante A-01", renglon.Ubicacion);
        Assert.Equal(new[] { "PRONTO", "TARDÍO" }, renglon.Lotes.Select(l => l.Codigo));
        Assert.Equal(5, renglon.Lotes[0].Cantidad);
    }

    [Fact]
    public async Task Un_lote_vencido_no_se_dispensa_ni_lo_ve_el_ciudadano_y_se_puede_dar_de_baja()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 6, "L1", Hoy.AddDays(3));
        await Cargar(e, 2, "L2", tipo: TipoMovimiento.EntradaDistribucion);
        var despues = Ahora.AddDays(5);
        var vencido = inicial.Lotes[0].Id;

        // Se consulta a los 5 días, con un dato que ya no es reciente: se confirma moviendo el otro lote
        await Assert.ThrowsAsync<ValidationException>(() => Sacar(e, vencido, 1, cuando: despues));
        var renglon = await Sacar(e, vencido, 1, TipoMovimiento.Baja, "Vencido", cuando: despues);

        Assert.Equal(7, renglon.Cantidad);
        Assert.Equal(5, renglon.CantidadVencida);
        var publico = await VerComoCiudadano(e, despues);
        Assert.Equal(2, publico.Cantidad);

        await Sacar(e, renglon.Lotes.Single(l => !l.Vencido).Id, 2, cuando: despues);
        Assert.Equal(0, await ResultadosVerificados(e, despues));
    }

    [Fact]
    public async Task La_confianza_publica_caduca_aunque_nadie_toque_el_inventario()
    {
        var e = await Preparar();
        await Cargar(e, 6);

        Assert.Equal(1, await ResultadosVerificados(e, Ahora.AddHours(47)));
        Assert.Equal(0, await ResultadosVerificados(e, Ahora.AddHours(49)));
    }

    [Fact]
    public async Task No_se_puede_sacar_mas_de_lo_que_hay_en_el_lote()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 3);

        var error = await Assert.ThrowsAsync<ValidationException>(() => Sacar(e, inicial.Lotes[0].Id, 4));

        Assert.Equal("cantidad", Assert.Single(error.Errors).PropertyName);
    }

    [Fact]
    public async Task Reenviar_un_movimiento_no_lo_aplica_dos_veces()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 10);
        var id = Guid.NewGuid();

        await Sacar(e, inicial.Lotes[0].Id, 3, idCliente: id);
        var repetido = await Sacar(e, inicial.Lotes[0].Id, 3, idCliente: id);

        Assert.Equal(7, repetido.Cantidad);
    }

    [Fact]
    public async Task Lo_registrado_sin_conexion_conserva_su_fecha()
    {
        var e = await Preparar();
        var lote = (await Cargar(e, 10, vence: Hoy, cuando: Ahora.AddDays(-3))).Lotes[0].Id;
        RegistrarMovimientoRequest Salida(DateTimeOffset registradoEn) => new(
            Guid.NewGuid(), e.ProductoId, TipoMovimiento.SalidaDispensacion, 1, lote, RegistradoEn: registradoEn);

        // Se entregó antes de que venciera el lote, aunque se envíe al día siguiente
        var ayer = Ahora.AddHours(-1);
        var trasEnviar = await Mover(e, Salida(ayer), cuando: Ahora.AddDays(1));
        Assert.Equal(9, trasEnviar.Cantidad);
        Assert.Equal(ayer.UtcDateTime, trasEnviar.UltimaActualizacionEn);

        // Uno anterior que llega después no atrasa la fecha del dato
        var atrasado = await Mover(e, Salida(Ahora.AddDays(-2)), cuando: Ahora.AddDays(1));
        Assert.Equal(8, atrasado.Cantidad);
        Assert.Equal(ayer.UtcDateTime, atrasado.UltimaActualizacionEn);

        await using var db = bd.CrearContexto();
        var fechas = await db.MovimientosInventario.Where(m => m.LoteId == lote && m.Cantidad == 1)
            .OrderBy(m => m.FechaOperacion).Select(m => m.FechaOperacion).ToListAsync();
        Assert.Equal([Ahora.AddDays(-2).UtcDateTime, ayer.UtcDateTime], fechas);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(-24 * 60)]
    public async Task Un_reloj_desajustado_no_cambia_la_fecha_del_dato(int horas)
    {
        var e = await Preparar();
        var lote = (await Cargar(e, 10, cuando: Ahora.AddDays(-1))).Lotes[0].Id;

        var tras = await Mover(e, new RegistrarMovimientoRequest(
            Guid.NewGuid(), e.ProductoId, TipoMovimiento.SalidaDispensacion, 1, lote,
            RegistradoEn: Ahora.AddHours(horas)));

        Assert.Equal(Ahora.UtcDateTime, tras.UltimaActualizacionEn);
    }

    [Fact]
    public async Task Dos_cambios_simultaneos_sobre_el_mismo_producto_chocan()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 10);
        await using var primero = bd.CrearContexto();
        await using var segundo = bd.CrearContexto();
        var a = await primero.Inventarios.SingleAsync(i => i.Id == inicial.Id);
        var b = await segundo.Inventarios.SingleAsync(i => i.Id == inicial.Id);

        a.Ubicacion = "Estante B-01";
        await primero.SaveChangesAsync();
        b.Ubicacion = "Estante C-01";

        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => segundo.SaveChangesAsync());
    }

    [Fact]
    public async Task Un_medicamento_nuevo_exige_lote_vencimiento_y_precio()
    {
        var e = await Preparar();
        RegistrarMovimientoRequest Entrada(string? lote, DateOnly? vence, decimal? precio) => new(
            Guid.NewGuid(), e.ProductoId, TipoMovimiento.CargaInicial, 1, null, lote, vence, precio);

        async Task Falla(string campo, RegistrarMovimientoRequest datos) => Assert.Contains(
            (await Assert.ThrowsAsync<ValidationException>(() => Mover(e, datos))).Errors,
            x => x.PropertyName == campo);

        await Falla("codigoLote", Entrada(null, Hoy.AddDays(1), 1));
        await Falla("fechaVencimiento", Entrada("L1", null, 1));
        await Falla("fechaVencimiento", Entrada("L1", Hoy.AddDays(-1), 1));
        await Falla("precioUnitario", Entrada("L1", Hoy.AddDays(1), null));
    }

    [Fact]
    public async Task Un_insumo_puede_no_tener_vencimiento()
    {
        var e = await Preparar(TipoProducto.Insumo);

        var renglon = await Mover(e, new RegistrarMovimientoRequest(
            Guid.NewGuid(), e.ProductoId, TipoMovimiento.CargaInicial, 5, CodigoLote: "I1", PrecioUnitario: 1));

        Assert.Null(renglon.Lotes[0].FechaVencimiento);
    }

    [Fact]
    public async Task Un_ajuste_exige_motivo_y_queda_en_la_auditoria()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 10);

        await Assert.ThrowsAsync<ValidationException>(() =>
            Sacar(e, inicial.Lotes[0].Id, 1, TipoMovimiento.AjusteNegativo));
        await Sacar(e, inicial.Lotes[0].Id, 1, TipoMovimiento.AjusteNegativo, "Rotura");

        await using var db = bd.CrearContexto();
        Assert.True(await db.AuditLogs.AnyAsync(a => a.EntidadId == inicial.Id && a.Accion == "INVENTARIO_AJUSTE"));
    }

    [Fact]
    public async Task El_conteo_ajusta_las_diferencias_una_sola_vez()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 10, cuando: Ahora.AddDays(-9));
        var conteo = new ConfirmarConteoRequest(Guid.NewGuid(), "Conteo físico",
            [new RenglonContado(inicial.Id, [new LoteContado(inicial.Lotes[0].Id, 10, 7)])]);

        var contado = Assert.Single(await Contar(e, conteo));
        var repetido = Assert.Single(await Contar(e, conteo));

        Assert.Equal(7, contado.Cantidad);
        Assert.Equal(7, repetido.Cantidad);
        Assert.Equal(NivelConfianza.Verificada, contado.NivelConfianza);
        await using var db = bd.CrearContexto();
        var ajuste = await db.MovimientosInventario.SingleAsync(
            m => m.InventarioId == inicial.Id && m.Tipo == TipoMovimiento.AjusteNegativo);
        Assert.Equal(3, ajuste.Cantidad);
    }

    [Fact]
    public async Task El_conteo_se_rechaza_si_entro_un_lote_mientras_se_contaba()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 10);
        await Cargar(e, 5, "L2", tipo: TipoMovimiento.EntradaDistribucion);

        await Assert.ThrowsAsync<ConflictoException>(() => Contar(e, new ConfirmarConteoRequest(
            Guid.NewGuid(), "Conteo físico",
            [new RenglonContado(inicial.Id, [new LoteContado(inicial.Lotes[0].Id, 10, 10)])])));
    }

    [Fact]
    public async Task El_conteo_no_borra_una_salida_registrada_mientras_se_contaba()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 10);
        await Sacar(e, inicial.Lotes[0].Id, 2);

        await Assert.ThrowsAsync<ConflictoException>(() => Contar(e, new ConfirmarConteoRequest(
            Guid.NewGuid(), "Conteo físico",
            [new RenglonContado(inicial.Id, [new LoteContado(inicial.Lotes[0].Id, 10, 10)])])));

        await using var db = bd.CrearContexto();
        Assert.Equal(8, (await db.Inventarios.SingleAsync(i => i.Id == inicial.Id)).Cantidad);
    }

    [Fact]
    public async Task No_se_toca_ni_se_consulta_otra_farmacia()
    {
        var e = await Preparar();

        await Assert.ThrowsAsync<ProhibidoException>(() => Mover(e, new RegistrarMovimientoRequest(
            Guid.NewGuid(), e.ProductoId, TipoMovimiento.CargaInicial, 1, CodigoLote: "L1",
            FechaVencimiento: Hoy.AddDays(9), PrecioUnitario: 1), farmaciaId: e.OtraFarmaciaId));

        await using var db = bd.CrearContexto();
        Assert.False(await db.Inventarios.AnyAsync(i => i.FarmaciaId == e.OtraFarmaciaId));
        await Assert.ThrowsAsync<ProhibidoException>(() => new ListarExistenciasHandler(
            db, new AlcanceService(e.Usuario, db), new RelojFijo(Ahora)).Handle(
            new ListarExistenciasQuery(Unidad.Farmacia(e.OtraFarmaciaId)), default));
    }

    [Fact]
    public async Task Cambiar_la_ubicacion_no_renueva_la_fecha_del_dato()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 10);
        await using var db = bd.CrearContexto();

        var renglon = await new ActualizarUbicacionHandler(
            db, new AlcanceService(e.Usuario, db), new RelojFijo(Ahora.AddDays(1))).Handle(
            new ActualizarUbicacionCommand(Unidad.Farmacia(e.FarmaciaId), inicial.Id, " Nevera 2 "), default);

        Assert.Equal("Nevera 2", renglon.Ubicacion);
        Assert.Equal(Ahora.UtcDateTime, renglon.UltimaActualizacionEn);
    }

    [Fact]
    public async Task El_historial_y_la_semana_reflejan_lo_dispensado()
    {
        var e = await Preparar();
        var inicial = await Cargar(e, 10);
        await Sacar(e, inicial.Lotes[0].Id, 2);
        // 02:00 UTC del día 2 todavía es día 1 en Cuba
        await Sacar(e, inicial.Lotes[0].Id, 3, cuando: new DateTimeOffset(2026, 12, 2, 2, 0, 0, TimeSpan.Zero));

        await using var db = bd.CrearContexto();
        var alcance = new AlcanceService(e.Usuario, db);
        var historial = await new ListarMovimientosHandler(db, alcance).Handle(
            new ListarMovimientosQuery(Unidad.Farmacia(e.FarmaciaId), inicial.Id, null, 1, 2), default);
        var semana = await new ObtenerDispensacionSemanalHandler(db, alcance, new RelojFijo(Ahora)).Handle(
            new ObtenerDispensacionSemanalQuery(e.FarmaciaId), default);

        Assert.Equal(3, historial.Total);
        Assert.Equal(2, historial.Items.Count);
        Assert.Equal("L1", historial.Items[0].Lote);
        Assert.Equal("Luisa Gómez", historial.Items[0].Usuario);
        Assert.Equal(7, semana.Count);
        Assert.Equal(Hoy, semana[^1].Fecha);
        Assert.Equal(5, semana[^1].VentaLibre);
    }
}
