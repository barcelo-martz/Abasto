using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Distribuciones;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class DistribucionesTests(BaseDatosFixture bd)
{
    private static readonly RelojFijo Reloj = new(new DateTimeOffset(2026, 12, 1, 15, 0, 0, TimeSpan.Zero));
    private static readonly DateOnly Hoy = new(2026, 12, 1);

    private sealed record Escenario(
        UsuarioFalso Almacenero, UsuarioFalso Farmaceutico, UsuarioFalso Ajeno, Guid AlmacenId, Guid FarmaciaId,
        Guid FarmaciaSinAlmacenId, Guid ProductoId, Guid OtroProductoId);

    private async Task<Escenario> Preparar()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();

        var almacen = new Almacen
        {
            Codigo = $"AL-{s}",
            Nombre = $"Almacén {s}",
            Direccion = "Calle 2",
            ProvinciaId = TerritorioSeed.Municipios()[0].ProvinciaId,
            Estado = EstadoUnidad.Activa,
        };
        Farmacia NuevaFarmacia(string sufijo, Guid? almacenId) => new()
        {
            Codigo = $"F-{s}{sufijo}",
            Nombre = $"Farmacia {s}{sufijo}",
            Direccion = "Calle 1",
            MunicipioId = TerritorioSeed.Municipios()[0].Id,
            Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = EstadoUnidad.Activa,
            AlmacenId = almacenId,
        };
        var farmacia = NuevaFarmacia("a", almacen.Id);
        var sinAlmacen = NuevaFarmacia("b", null);
        var categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento };
        Producto NuevoProducto(string sufijo) => new()
        {
            Codigo = $"P-{s}{sufijo}",
            Nombre = $"Producto {s}{sufijo}",
            Tipo = TipoProducto.Medicamento,
            Categoria = categoria,
            Activo = true,
        };
        var producto = NuevoProducto("a");
        var otro = NuevoProducto("b");
        Usuario NuevoUsuario(string nombre, RolUsuario rol) => new()
        {
            Correo = $"{nombre}-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = nombre,
            Apellidos = "Prueba",
            Rol = rol,
            Estado = EstadoUsuario.Activo,
            AlmacenId = rol == RolUsuario.PersonalAlmacen ? almacen.Id : null,
            FarmaciaId = rol == RolUsuario.PersonalFarmacia ? farmacia.Id : null,
        };
        var almacenero = NuevoUsuario("almacenero", RolUsuario.PersonalAlmacen);
        var farmaceutico = NuevoUsuario("farmaceutico", RolUsuario.PersonalFarmacia);
        var ajeno = NuevoUsuario("ajeno", RolUsuario.PersonalFarmacia);
        ajeno.FarmaciaId = sinAlmacen.Id;
        db.AddRange(almacen, farmacia, sinAlmacen, categoria, producto, otro, almacenero, farmaceutico, ajeno);
        await db.SaveChangesAsync();

        return new Escenario(
            new UsuarioFalso { Id = almacenero.Id, Rol = almacenero.Rol, AlmacenId = almacen.Id },
            new UsuarioFalso { Id = farmaceutico.Id, Rol = farmaceutico.Rol, FarmaciaId = farmacia.Id },
            new UsuarioFalso { Id = ajeno.Id, Rol = ajeno.Rol, FarmaciaId = sinAlmacen.Id },
            almacen.Id, farmacia.Id, sinAlmacen.Id, producto.Id, otro.Id);
    }

    private async Task<RenglonInventarioDto> Mover(
        UsuarioFalso usuario, Unidad unidad, RegistrarMovimientoRequest datos)
    {
        var comando = new RegistrarMovimientoCommand(unidad, datos);
        await new RegistrarMovimientoValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new RegistrarMovimientoHandler(db, new AlcanceService(usuario, db), usuario, Reloj)
            .Handle(comando, default);
    }

    private Task<RenglonInventarioDto> Entrar(
        Escenario e, decimal cantidad, decimal? monto, string lote = "L1", DateOnly? vence = null,
        TipoMovimiento tipo = TipoMovimiento.EntradaDistribucion, Guid? producto = null) =>
        Mover(e.Almacenero, Unidad.Almacen(e.AlmacenId), new RegistrarMovimientoRequest(
            Guid.NewGuid(), producto ?? e.ProductoId, tipo, cantidad, CodigoLote: lote,
            FechaVencimiento: vence ?? Hoy.AddYears(1), MontoTotal: monto));

    private async Task<Guid> Enviar(
        Escenario e, decimal cantidad, Guid? id = null, Guid? farmacia = null, UsuarioFalso? usuario = null,
        params LineaSolicitada[] mas)
    {
        var comando = new RegistrarDistribucionCommand(new RegistrarDistribucionRequest(
            id ?? Guid.NewGuid(), farmacia ?? e.FarmaciaId, [new LineaSolicitada(e.ProductoId, cantidad), .. mas]));
        await new RegistrarDistribucionValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new RegistrarDistribucionHandler(db, usuario ?? e.Almacenero, Reloj).Handle(comando, default);
    }

    private async Task<DistribucionDto> Ver(UsuarioFalso usuario, Guid id)
    {
        await using var db = bd.CrearContexto();
        return await new ObtenerDistribucionHandler(db, new AlcanceService(usuario, db))
            .Handle(new ObtenerDistribucionQuery(id), default);
    }

    private async Task Confirmar(UsuarioFalso usuario, Guid id, string? nota, params LineaRecibida[] lineas)
    {
        var comando = new ConfirmarRecepcionCommand(id, new ConfirmarRecepcionRequest(lineas, nota));
        await new ConfirmarRecepcionValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        await new ConfirmarRecepcionHandler(db, new AlcanceService(usuario, db), usuario, Reloj)
            .Handle(comando, default);
    }

    private async Task ConfirmarTodo(Escenario e, Guid id)
    {
        var d = await Ver(e.Farmaceutico, id);
        await Confirmar(e.Farmaceutico, id, null,
            [.. d.Lineas.Select(l => new LineaRecibida(l.Id, l.CantidadEnviada))]);
    }

    private async Task Cancelar(UsuarioFalso usuario, Guid id)
    {
        await using var db = bd.CrearContexto();
        await new CancelarDistribucionHandler(db, new AlcanceService(usuario, db), usuario, Reloj)
            .Handle(new CancelarDistribucionCommand(id, "Se rompió el camión"), default);
    }

    private async Task<RenglonInventarioDto?> Existencia(UsuarioFalso usuario, Unidad unidad, Guid productoId)
    {
        await using var db = bd.CrearContexto();
        var filas = await new ListarExistenciasHandler(db, new AlcanceService(usuario, db), Reloj)
            .Handle(new ListarExistenciasQuery(unidad), default);
        return filas.SingleOrDefault(f => f.ProductoId == productoId);
    }

    private Task<RenglonInventarioDto?> EnAlmacen(Escenario e) =>
        Existencia(e.Almacenero, Unidad.Almacen(e.AlmacenId), e.ProductoId);

    private Task<RenglonInventarioDto?> EnFarmacia(Escenario e) =>
        Existencia(e.Farmaceutico, Unidad.Farmacia(e.FarmaciaId), e.ProductoId);

    private static string Campo(ValidationException ex) => Assert.Single(ex.Errors).PropertyName;

    // HU-16

    [Fact]
    public async Task El_almacen_guarda_la_cantidad_y_el_monto_total_tal_como_se_escriben()
    {
        var e = await Preparar();

        // 1000 / 3 no es exacto: el monto no puede salir redondeado
        await Entrar(e, 3, 1000, tipo: TipoMovimiento.CargaInicial);

        var renglon = await EnAlmacen(e);
        Assert.Equal(3, renglon!.Cantidad);
        Assert.Equal(1000, renglon.MontoTotal);
        await using var db = bd.CrearContexto();
        Assert.Equal(1000, (await db.Inventarios.SingleAsync(i => i.Id == renglon.Id)).MontoTotal);
    }

    [Fact]
    public async Task Otra_entrada_suma_su_monto_al_que_habia()
    {
        var e = await Preparar();
        await Entrar(e, 100, 250, tipo: TipoMovimiento.CargaInicial);

        var renglon = await Entrar(e, 50, 200, "L2");

        Assert.Equal(150, renglon.Cantidad);
        Assert.Equal(450, renglon.MontoTotal);
        Assert.Equal(3, renglon.PrecioUnitario);
    }

    [Fact]
    public async Task El_monto_es_obligatorio_y_el_almacen_no_dispensa()
    {
        var e = await Preparar();
        Assert.Equal("montoTotal", Campo(await Assert.ThrowsAsync<ValidationException>(() => Entrar(e, 5, null))));

        var renglon = await Entrar(e, 5, 10);
        var ex = await Assert.ThrowsAsync<ValidationException>(() => Mover(
            e.Almacenero, Unidad.Almacen(e.AlmacenId), new RegistrarMovimientoRequest(
                Guid.NewGuid(), e.ProductoId, TipoMovimiento.SalidaDispensacion, 1, renglon.Lotes[0].Id)));
        Assert.Equal("tipo", Campo(ex));
    }

    [Fact]
    public async Task El_conteo_funciona_tambien_en_el_almacen()
    {
        var e = await Preparar();
        var renglon = await Entrar(e, 10, 20);
        var comando = new ConfirmarConteoCommand(Unidad.Almacen(e.AlmacenId), new ConfirmarConteoRequest(
            Guid.NewGuid(), "Conteo mensual", [new(renglon.Id, [new(renglon.Lotes[0].Id, 10, 8)])]));

        for (var vez = 0; vez < 2; vez++)
        {
            await using var db = bd.CrearContexto();
            var filas = await new ConfirmarConteoHandler(
                db, new AlcanceService(e.Almacenero, db), e.Almacenero, Reloj).Handle(comando, default);
            Assert.Equal(8, Assert.Single(filas).Cantidad);
            Assert.Equal(16, filas[0].MontoTotal);
        }
    }

    [Fact]
    public async Task Solo_el_personal_del_almacen_lo_modifica_y_la_farmacia_no_lo_ve()
    {
        var e = await Preparar();
        var admin = new UsuarioFalso { Id = e.Almacenero.Id, Rol = RolUsuario.Administrador };
        await Entrar(e, 5, 10);

        Assert.NotNull(await Existencia(admin, Unidad.Almacen(e.AlmacenId), e.ProductoId));
        await Assert.ThrowsAsync<ProhibidoException>(() =>
            Existencia(e.Farmaceutico, Unidad.Almacen(e.AlmacenId), e.ProductoId));
        await Assert.ThrowsAsync<ProhibidoException>(() => Mover(
            admin, Unidad.Almacen(e.AlmacenId), new RegistrarMovimientoRequest(
                Guid.NewGuid(), e.ProductoId, TipoMovimiento.EntradaDistribucion, 1, CodigoLote: "L1",
                FechaVencimiento: Hoy.AddYears(1), MontoTotal: 1)));
    }

    // HU-17

    [Fact]
    public async Task Distribuir_hasta_lo_disponible_lo_descuenta_del_almacen()
    {
        var e = await Preparar();
        await Entrar(e, 100, 300);

        var id = await Enviar(e, 40);

        var almacen = await EnAlmacen(e);
        Assert.Equal(60, almacen!.Cantidad);
        Assert.Equal(180, almacen.MontoTotal);
        Assert.Null(await EnFarmacia(e));
        var d = await Ver(e.Farmaceutico, id);
        Assert.Equal(EstadoDistribucion.EnTransito, d.Estado);
        Assert.Matches(@"^D-\d{6}$", d.Codigo);
        Assert.Equal(120, d.MontoTotal);

        await Enviar(e, 60);
        Assert.Equal(0, (await EnAlmacen(e))!.Cantidad);
    }

    [Fact]
    public async Task Distribuir_mas_de_lo_disponible_se_rechaza_y_no_descuenta_nada()
    {
        var e = await Preparar();
        await Entrar(e, 10, 30);
        await Entrar(e, 5, 5, producto: e.OtroProductoId);

        var ex = await Assert.ThrowsAsync<ValidationException>(() =>
            Enviar(e, 4, mas: new LineaSolicitada(e.OtroProductoId, 5.01m)));

        Assert.Equal("lineas.1.cantidad", Campo(ex));
        Assert.Equal(10, (await EnAlmacen(e))!.Cantidad);
    }

    [Fact]
    public async Task Sale_primero_lo_que_vence_antes_y_nunca_lo_vencido()
    {
        var e = await Preparar();
        await Entrar(e, 10, 10, "TARDE", Hoy.AddYears(2));
        await Entrar(e, 10, 10, "PRONTO", Hoy.AddMonths(2));
        var renglon = await Entrar(e, 10, 10, "CADUCO");
        var caduco = renglon.Lotes.Single(l => l.Codigo == "CADUCO").Id;
        await using (var db = bd.CrearContexto())
            await db.LotesInventario.Where(l => l.Id == caduco)
                .ExecuteUpdateAsync(u => u.SetProperty(l => l.FechaVencimiento, Hoy.AddDays(-1)));

        var d = await Ver(e.Almacenero, await Enviar(e, 15));

        Assert.Equal([("PRONTO", 10m), ("TARDE", 5m)], d.Lineas.Select(l => (l.Lote, l.CantidadEnviada)));
        Assert.Equal("lineas.0.cantidad",
            Campo(await Assert.ThrowsAsync<ValidationException>(() => Enviar(e, 6))));
    }

    [Fact]
    public async Task Reenviar_la_misma_distribucion_no_descuenta_dos_veces()
    {
        var e = await Preparar();
        await Entrar(e, 10, 10);
        var id = Guid.NewGuid();

        Assert.Equal(id, await Enviar(e, 4, id));
        Assert.Equal(id, await Enviar(e, 4, id));

        Assert.Equal(6, (await EnAlmacen(e))!.Cantidad);
    }

    [Fact]
    public async Task Dos_envios_simultaneos_no_reparten_mas_de_lo_que_hay()
    {
        var e = await Preparar();
        await Entrar(e, 10, 10);

        var resultados = await Task.WhenAll(Enumerable.Range(0, 4).Select(async _ =>
        {
            try { await Enviar(e, 7); return true; }
            catch (Exception ex) when (ex is ConflictoException or ValidationException) { return false; }
        }));

        Assert.Single(resultados, enviado => enviado);
        Assert.Equal(3, (await EnAlmacen(e))!.Cantidad);
    }

    [Fact]
    public async Task Solo_se_distribuye_a_farmacias_activas_que_abastece_el_almacen()
    {
        var e = await Preparar();
        await Entrar(e, 10, 10);

        Assert.Equal("farmaciaId", Campo(await Assert.ThrowsAsync<ValidationException>(() =>
            Enviar(e, 1, farmacia: e.FarmaciaSinAlmacenId))));
        await Assert.ThrowsAsync<ProhibidoException>(() => Enviar(e, 1, usuario: e.Farmaceutico));

        await using (var db = bd.CrearContexto())
            await db.Farmacias.Where(f => f.Id == e.FarmaciaId)
                .ExecuteUpdateAsync(u => u.SetProperty(f => f.Estado, EstadoUnidad.Inactiva));
        Assert.Equal("farmaciaId", Campo(await Assert.ThrowsAsync<ValidationException>(() => Enviar(e, 1))));
    }

    // HU-15

    [Fact]
    public async Task Confirmar_la_recepcion_suma_lo_recibido_con_su_lote()
    {
        var e = await Preparar();
        await Entrar(e, 100, 300, "LOTE-9", Hoy.AddMonths(8));
        var id = await Enviar(e, 40);
        var linea = Assert.Single((await Ver(e.Farmaceutico, id)).Lineas);
        Assert.Null(linea.PrecioFarmacia);

        await Confirmar(e.Farmaceutico, id, null, new LineaRecibida(linea.Id, 40, 4.5m));

        var renglon = await EnFarmacia(e);
        Assert.Equal(40, renglon!.Cantidad);
        Assert.Equal(4.5m, renglon.PrecioUnitario);
        var lote = Assert.Single(renglon.Lotes);
        Assert.Equal(("LOTE-9", Hoy.AddMonths(8)), (lote.Codigo, lote.FechaVencimiento));
        Assert.Equal(EstadoDistribucion.Confirmada, (await Ver(e.Almacenero, id)).Estado);

        // La siguiente se suma y no toca el precio de la farmacia
        await ConfirmarTodo(e, await Enviar(e, 10));
        renglon = await EnFarmacia(e);
        Assert.Equal(50, renglon!.Cantidad);
        Assert.Equal(4.5m, renglon.PrecioUnitario);
    }

    [Fact]
    public async Task No_se_confirma_dos_veces_ni_desde_otra_farmacia()
    {
        var e = await Preparar();
        await Entrar(e, 10, 10);
        var id = await Enviar(e, 4);
        var linea = new LineaRecibida((await Ver(e.Farmaceutico, id)).Lineas[0].Id, 4);

        await Assert.ThrowsAsync<NoEncontradoException>(() => Confirmar(e.Ajeno, id, null, linea));
        await Assert.ThrowsAsync<ProhibidoException>(() => Confirmar(e.Almacenero, id, null, linea));
        await Confirmar(e.Farmaceutico, id, null, linea);
        await Assert.ThrowsAsync<ConflictoException>(() => Confirmar(e.Farmaceutico, id, null, linea));
        await Assert.ThrowsAsync<ConflictoException>(() => Cancelar(e.Almacenero, id));

        Assert.Equal(4, (await EnFarmacia(e))!.Cantidad);
    }

    [Fact]
    public async Task Si_llega_menos_hay_que_explicarlo_y_solo_suma_lo_recibido()
    {
        var e = await Preparar();
        await Entrar(e, 10, 10);
        var id = await Enviar(e, 8);
        var linea = (await Ver(e.Farmaceutico, id)).Lineas[0].Id;

        Assert.Equal("observaciones", Campo(await Assert.ThrowsAsync<ValidationException>(() =>
            Confirmar(e.Farmaceutico, id, " ", new LineaRecibida(linea, 5)))));
        Assert.Equal("lineas", Campo(await Assert.ThrowsAsync<ValidationException>(() =>
            Confirmar(e.Farmaceutico, id, "Sobran", new LineaRecibida(linea, 9)))));
        await Confirmar(e.Farmaceutico, id, "Tres cajas rotas", new LineaRecibida(linea, 5));

        Assert.Equal(5, (await EnFarmacia(e))!.Cantidad);
        var d = await Ver(e.Almacenero, id);
        Assert.Equal(5, d.Lineas[0].CantidadRecibida);
        Assert.Equal("Tres cajas rotas", d.NotaCierre);
    }

    [Fact]
    public async Task Un_codigo_de_lote_repetido_con_otro_vencimiento_se_recibe_aparte()
    {
        var e = await Preparar();
        await Mover(e.Farmaceutico, Unidad.Farmacia(e.FarmaciaId), new RegistrarMovimientoRequest(
            Guid.NewGuid(), e.ProductoId, TipoMovimiento.CargaInicial, 3, CodigoLote: "L1",
            FechaVencimiento: Hoy.AddMonths(1), PrecioUnitario: 2));
        await Entrar(e, 10, 10, "L1", Hoy.AddYears(1));

        await ConfirmarTodo(e, await Enviar(e, 4));

        var renglon = await EnFarmacia(e);
        Assert.Equal([("L1", 3m), ("L1-2", 4m)], renglon!.Lotes.Select(l => (l.Codigo, l.Cantidad)));
    }

    [Fact]
    public async Task Cancelar_en_camino_devuelve_cantidad_y_monto_al_lote()
    {
        var e = await Preparar();
        await Entrar(e, 10, 100);
        var id = await Enviar(e, 10);
        await Entrar(e, 10, 300, "L2");

        await Cancelar(e.Almacenero, id);

        var renglon = await EnAlmacen(e);
        Assert.Equal(20, renglon!.Cantidad);
        Assert.Equal(400, renglon.MontoTotal);
        Assert.Equal([10m, 10m], renglon.Lotes.Select(l => l.Cantidad));
        Assert.Equal(EstadoDistribucion.Cancelada, (await Ver(e.Farmaceutico, id)).Estado);
        await Assert.ThrowsAsync<ConflictoException>(() => ConfirmarTodo(e, id));
    }

    // HU-18

    [Fact]
    public async Task El_historial_lista_los_movimientos_con_su_distribucion()
    {
        var e = await Preparar();
        await Entrar(e, 10, 25, tipo: TipoMovimiento.CargaInicial);
        var id = await Enviar(e, 4);
        var codigo = (await Ver(e.Almacenero, id)).Codigo;

        await using var db = bd.CrearContexto();
        var historial = await new ListarMovimientosHandler(db, new AlcanceService(e.Almacenero, db)).Handle(
            new ListarMovimientosQuery(Unidad.Almacen(e.AlmacenId), null, null, 1, 20), default);

        Assert.Equal(
            [(TipoMovimiento.SalidaDistribucion, 4m, 10m, codigo), (TipoMovimiento.CargaInicial, 10m, 25m, null)],
            historial.Items.Select(m => (m.Tipo, m.Cantidad, m.MontoTotal, m.Distribucion)));
    }

    [Fact]
    public async Task Cada_rol_lista_solo_las_distribuciones_de_su_alcance()
    {
        var e = await Preparar();
        await Entrar(e, 10, 10);
        var id = await Enviar(e, 4);

        async Task<int> Contar(UsuarioFalso usuario, EstadoDistribucion? estado = null)
        {
            await using var db = bd.CrearContexto();
            var pagina = await new ListarDistribucionesHandler(new AlcanceService(usuario, db))
                .Handle(new ListarDistribucionesQuery(estado, 1, 20), default);
            Assert.All(pagina.Items, d => Assert.Equal((id, 1), (d.Id, d.Productos)));
            return pagina.Total;
        }

        Assert.Equal(1, await Contar(e.Almacenero));
        Assert.Equal(1, await Contar(e.Farmaceutico, EstadoDistribucion.EnTransito));
        Assert.Equal(0, await Contar(e.Farmaceutico, EstadoDistribucion.Confirmada));
        Assert.Equal(0, await Contar(e.Ajeno));
    }
}
