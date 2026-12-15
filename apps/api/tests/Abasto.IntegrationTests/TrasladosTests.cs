using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Notificaciones;
using Abasto.Application.Features.Traslados;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class TrasladosTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Hoy = new(2026, 12, 1);
    private static readonly Guid Mio = TerritorioSeed.Municipios()[7].Id;
    private static readonly Guid Ajeno = TerritorioSeed.Municipios()[8].Id;

    private sealed record Escenario(
        Guid Pide, Guid Cede, Guid Lejana, Guid Producto, UsuarioFalso PersonalPide, UsuarioFalso PersonalCede,
        UsuarioFalso Supervisor);

    /// <summary>
    /// Dos farmacias del municipio y una de otro. La que cede tiene 40: 10 que vencen pronto, 30 que vencen después
    /// y 5 ya vencidos, que no cuentan.
    /// </summary>
    private async Task<Escenario> Preparar()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();

        Farmacia NuevaFarmacia(string sufijo, Guid municipioId) => new()
        {
            Codigo = $"F-{s}{sufijo}",
            Nombre = $"Farmacia {s}{sufijo}",
            Direccion = "Calle 1",
            MunicipioId = municipioId,
            Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = EstadoUnidad.Activa,
        };
        var pide = NuevaFarmacia("a", Mio);
        var cede = NuevaFarmacia("b", Mio);
        var lejana = NuevaFarmacia("c", Ajeno);
        var producto = new Producto
        {
            Codigo = $"P-{s}",
            Nombre = $"Producto {s}",
            Tipo = TipoProducto.Medicamento,
            Categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento },
            Activo = true,
        };
        Usuario Cuenta(string nombre, RolUsuario rol, Guid? farmaciaId = null) => new()
        {
            Correo = $"{nombre}-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Ana",
            Apellidos = nombre,
            Rol = rol,
            Estado = EstadoUsuario.Activo,
            MunicipioId = rol == RolUsuario.SupervisorMunicipal ? Mio : null,
            FarmaciaId = farmaciaId,
        };
        var personalPide = Cuenta("pide", RolUsuario.PersonalFarmacia, pide.Id);
        var personalCede = Cuenta("cede", RolUsuario.PersonalFarmacia, cede.Id);
        var supervisor = Cuenta("supervisor", RolUsuario.SupervisorMunicipal);
        Inventario Existencia(Farmacia farmacia, params LoteInventario[] lotes) => new()
        {
            FarmaciaId = farmacia.Id,
            ProductoId = producto.Id,
            Cantidad = lotes.Sum(l => l.Cantidad),
            PrecioUnitario = 3,
            Minimo = 5,
            UltimaActualizacionEn = Ahora.UtcDateTime,
            Lotes = lotes,
        };
        db.AddRange(pide, cede, lejana, producto, personalPide, personalCede, supervisor,
            Existencia(cede,
                new LoteInventario { Codigo = "PRONTO", Cantidad = 10, FechaVencimiento = Hoy.AddDays(20) },
                new LoteInventario { Codigo = "LUEGO", Cantidad = 30, FechaVencimiento = Hoy.AddDays(300) },
                new LoteInventario { Codigo = "VIEJO", Cantidad = 5, FechaVencimiento = Hoy.AddDays(-1) }),
            Existencia(lejana, new LoteInventario { Codigo = "L", Cantidad = 90, FechaVencimiento = Hoy.AddDays(90) }));
        await db.SaveChangesAsync();

        UsuarioFalso Falso(Usuario u) => new()
        {
            Id = u.Id, Rol = u.Rol, FarmaciaId = u.FarmaciaId, MunicipioId = u.MunicipioId,
        };
        return new Escenario(pide.Id, cede.Id, lejana.Id, producto.Id,
            Falso(personalPide), Falso(personalCede), Falso(supervisor));
    }

    private async Task<Guid> Solicitar(
        Escenario e, decimal cantidad, Guid? origen = null, Guid? idCliente = null, UsuarioFalso? quien = null)
    {
        var comando = new SolicitarTrasladoCommand(new SolicitarTrasladoRequest(
            idCliente ?? Guid.NewGuid(), origen ?? e.Cede, e.Producto, cantidad, "  Falta para un paciente  "));
        await new SolicitarTrasladoValidator().ValidateAndThrowAsync(comando);
        var usuario = quien ?? e.PersonalPide;
        await using var db = bd.CrearContexto();
        return await new SolicitarTrasladoHandler(db, usuario, new RelojFijo(Ahora)).Handle(comando, default);
    }

    private async Task Aprobar(UsuarioFalso usuario, Guid id, decimal? cantidad = null)
    {
        await using var db = bd.CrearContexto();
        await new AprobarTrasladoHandler(db, new AlcanceService(usuario, db), usuario, new RelojFijo(Ahora))
            .Handle(new AprobarTrasladoCommand(id, new AprobarTrasladoRequest(cantidad, "Adelante")), default);
    }

    private async Task Rechazar(UsuarioFalso usuario, Guid id, string comentario)
    {
        var comando = new RechazarTrasladoCommand(id, comentario);
        await new RechazarTrasladoValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        await new RechazarTrasladoHandler(db, new AlcanceService(usuario, db), usuario, new RelojFijo(Ahora))
            .Handle(comando, default);
    }

    private async Task Recibir(UsuarioFalso usuario, Guid id)
    {
        await using var db = bd.CrearContexto();
        await new RecibirTrasladoHandler(db, usuario, new RelojFijo(Ahora))
            .Handle(new RecibirTrasladoCommand(id), default);
    }

    private async Task Cancelar(UsuarioFalso usuario, Guid id)
    {
        await using var db = bd.CrearContexto();
        await new CancelarTrasladoHandler(db, usuario, new RelojFijo(Ahora))
            .Handle(new CancelarTrasladoCommand(id), default);
    }

    private async Task<TrasladoDto> Obtener(UsuarioFalso usuario, Guid id)
    {
        await using var db = bd.CrearContexto();
        return await new ObtenerTrasladoHandler(db, new AlcanceService(usuario, db), new RelojFijo(Ahora))
            .Handle(new ObtenerTrasladoQuery(id), default);
    }

    private async Task<IReadOnlyList<TrasladoDto>> Listar(UsuarioFalso usuario)
    {
        await using var db = bd.CrearContexto();
        return await new ListarTrasladosHandler(db, new AlcanceService(usuario, db), new RelojFijo(Ahora))
            .Handle(new ListarTrasladosQuery(), default);
    }

    private async Task<NotificacionesDto> Notificaciones(UsuarioFalso usuario)
    {
        await using var db = bd.CrearContexto();
        return await new ListarNotificacionesHandler(db, usuario).Handle(new ListarNotificacionesQuery(), default);
    }

    private async Task<Dictionary<string, decimal>> Lotes(Guid farmaciaId, Guid productoId)
    {
        await using var db = bd.CrearContexto();
        return await db.LotesInventario
            .Where(l => l.Inventario.FarmaciaId == farmaciaId && l.Inventario.ProductoId == productoId)
            .ToDictionaryAsync(l => l.Codigo, l => l.Cantidad);
    }

    [Fact]
    public async Task La_farmacia_ve_quien_lo_tiene_y_su_solicitud_avisa_al_supervisor()
    {
        var e = await Preparar();

        await using (var db = bd.CrearContexto())
        {
            var origenes = await new OrigenesTrasladoHandler(db, e.PersonalPide, new RelojFijo(Ahora))
                .Handle(new OrigenesTrasladoQuery(e.Producto), default);
            // Solo las de su municipio, sin contar lo vencido
            Assert.Equal([(e.Cede, 40m)], origenes.Select(o => (o.FarmaciaId, o.Disponible)));
        }

        var id = await Solicitar(e, 15);

        var traslado = await Obtener(e.Supervisor, id);
        Assert.Equal((EstadoTraslado.Solicitado, 15m, 40m, "Falta para un paciente"),
            (traslado.Estado, traslado.CantidadSolicitada, traslado.DisponibleOrigen, traslado.Motivo));
        Assert.StartsWith("T-", traslado.Codigo);
        var aviso = Assert.Single((await Notificaciones(e.Supervisor)).Items);
        Assert.Equal((TipoNotificacion.TrasladoSolicitado, id), (aviso.Tipo, aviso.ReferenciaId));

        // Reenviar la misma solicitud no la duplica; pedir otra vez lo mismo, sí se rechaza
        Assert.Equal(id, await Solicitar(e, 15, idCliente: id));
        await Assert.ThrowsAsync<ConflictoException>(() => Solicitar(e, 5));
        Assert.Single(await Listar(e.PersonalPide));
    }

    [Fact]
    public async Task No_se_pide_mas_de_lo_que_hay_ni_a_otro_municipio_ni_a_si_misma()
    {
        var e = await Preparar();

        foreach (var (cantidad, origen, campo) in new[]
        {
            (41m, e.Cede, "cantidad"), (5m, e.Lejana, "farmaciaOrigenId"), (5m, e.Pide, "farmaciaOrigenId"),
        })
            Assert.Contains(
                (await Assert.ThrowsAsync<ValidationException>(() => Solicitar(e, cantidad, origen))).Errors,
                error => error.PropertyName == campo);

        await Assert.ThrowsAsync<ProhibidoException>(() => Solicitar(e, 5, quien: e.Supervisor));
    }

    [Fact]
    public async Task Al_aprobar_sale_del_origen_lo_que_vence_antes_y_al_recibir_llega_con_sus_lotes()
    {
        var e = await Preparar();
        var id = await Solicitar(e, 20);

        await Aprobar(e.Supervisor, id, 15);

        var aprobado = await Obtener(e.PersonalCede, id);
        Assert.Equal((EstadoTraslado.EnTransito, 15m, "Adelante"),
            (aprobado.Estado, aprobado.CantidadAprobada, aprobado.ComentarioResolucion));
        Assert.Equal(new Dictionary<string, decimal> { ["PRONTO"] = 0, ["LUEGO"] = 25, ["VIEJO"] = 5 },
            await Lotes(e.Cede, e.Producto));
        Assert.Contains((await Notificaciones(e.PersonalPide)).Items, n => n.Titulo.Contains("aprobado"));
        Assert.Contains((await Notificaciones(e.PersonalCede)).Items, n => n.Titulo.Contains("Entrega"));

        // Solo la que lo pidió lo recibe
        await Assert.ThrowsAsync<NoEncontradoException>(() => Recibir(e.PersonalCede, id));
        await Recibir(e.PersonalPide, id);

        Assert.Equal(EstadoTraslado.Recibido, (await Obtener(e.PersonalPide, id)).Estado);
        Assert.Equal(new Dictionary<string, decimal> { ["PRONTO"] = 10, ["LUEGO"] = 5 },
            await Lotes(e.Pide, e.Producto));
        await using var db = bd.CrearContexto();
        var nuevo = await db.Inventarios.Include(i => i.Lotes)
            .SingleAsync(i => i.FarmaciaId == e.Pide && i.ProductoId == e.Producto);
        Assert.Equal((15m, 3m), (nuevo.Cantidad, nuevo.PrecioUnitario));
        Assert.Equal(new DateOnly?[] { Hoy.AddDays(20), Hoy.AddDays(300) },
            nuevo.Lotes.OrderBy(l => l.FechaVencimiento).Select(l => l.FechaVencimiento));
        Assert.Equal(4, await db.MovimientosInventario.CountAsync(m => m.ReferenciaId == id));

        await Assert.ThrowsAsync<ConflictoException>(() => Recibir(e.PersonalPide, id));
    }

    [Fact]
    public async Task No_se_aprueba_mas_de_lo_pedido_ni_de_lo_que_queda()
    {
        var e = await Preparar();
        var id = await Solicitar(e, 20);

        Assert.Contains((await Assert.ThrowsAsync<ValidationException>(() => Aprobar(e.Supervisor, id, 21))).Errors,
            error => error.PropertyName == "cantidad");

        // Mientras esperaba, el origen dispensó
        await using (var db = bd.CrearContexto())
            await db.LotesInventario.Where(l => l.Inventario.FarmaciaId == e.Cede && l.Codigo == "LUEGO")
                .ExecuteUpdateAsync(s => s.SetProperty(l => l.Cantidad, 0));
        await using (var db = bd.CrearContexto())
            await db.Inventarios.Where(i => i.FarmaciaId == e.Cede)
                .ExecuteUpdateAsync(s => s.SetProperty(i => i.Cantidad, 15));
        Assert.Equal(10m, (await Obtener(e.Supervisor, id)).DisponibleOrigen);
        await Assert.ThrowsAsync<ValidationException>(() => Aprobar(e.Supervisor, id));

        await Aprobar(e.Supervisor, id, 10);
        Assert.Equal(EstadoTraslado.EnTransito, (await Obtener(e.Supervisor, id)).Estado);
    }

    [Fact]
    public async Task Rechazar_exige_explicarlo_y_avisa_a_quien_lo_pidio()
    {
        var e = await Preparar();
        var id = await Solicitar(e, 5);

        await Assert.ThrowsAsync<ValidationException>(() => Rechazar(e.Supervisor, id, " "));
        await Rechazar(e.Supervisor, id, "Esa farmacia también lo necesita");

        var rechazado = await Obtener(e.PersonalPide, id);
        Assert.Equal((EstadoTraslado.Rechazado, "Esa farmacia también lo necesita"),
            (rechazado.Estado, rechazado.ComentarioResolucion));
        var aviso = (await Notificaciones(e.PersonalPide)).Items.First();
        Assert.Equal("Esa farmacia también lo necesita", aviso.Mensaje);
        Assert.Equal(40, (await Lotes(e.Cede, e.Producto)).Where(l => l.Key != "VIEJO").Sum(l => l.Value));
        await Assert.ThrowsAsync<ConflictoException>(() => Aprobar(e.Supervisor, id));
        await Assert.ThrowsAsync<ConflictoException>(() => Cancelar(e.PersonalPide, id));
    }

    [Fact]
    public async Task Solo_quien_lo_pidio_lo_cancela_y_solo_su_supervisor_lo_resuelve()
    {
        var e = await Preparar();
        var id = await Solicitar(e, 5);
        var vecino = new UsuarioFalso { Id = e.Supervisor.Id, Rol = RolUsuario.SupervisorMunicipal, MunicipioId = Ajeno };

        await Assert.ThrowsAsync<NoEncontradoException>(() => Aprobar(vecino, id));
        await Assert.ThrowsAsync<ProhibidoException>(() => Aprobar(e.PersonalCede, id));
        await Assert.ThrowsAsync<NoEncontradoException>(() => Cancelar(e.PersonalCede, id));
        Assert.Empty(await Listar(vecino));
        // La que cede lo ve, para saber qué le piden
        Assert.Single(await Listar(e.PersonalCede));

        await Cancelar(e.PersonalPide, id);
        Assert.Equal(EstadoTraslado.Cancelado, (await Obtener(e.Supervisor, id)).Estado);
        await Assert.ThrowsAsync<ConflictoException>(() => Aprobar(e.Supervisor, id));
    }

    [Fact]
    public async Task Las_notificaciones_se_marcan_como_leidas()
    {
        var e = await Preparar();
        await Solicitar(e, 5);
        await using (var db = bd.CrearContexto())
            await new MarcarNotificacionesLeidasHandler(db, e.PersonalPide, new RelojFijo(Ahora))
                .Handle(new MarcarNotificacionesLeidasCommand(null), default);
        Assert.Equal(1, (await Notificaciones(e.Supervisor)).SinLeer);

        await using (var db = bd.CrearContexto())
            await new MarcarNotificacionesLeidasHandler(db, e.Supervisor, new RelojFijo(Ahora))
                .Handle(new MarcarNotificacionesLeidasCommand(null), default);

        var despues = await Notificaciones(e.Supervisor);
        Assert.Equal(0, despues.SinLeer);
        Assert.True(Assert.Single(despues.Items).Leida);
    }
}
