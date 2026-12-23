using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Cuenta;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class AvisosLlegadaTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Hoy = new(2026, 12, 1);
    private static readonly Guid Municipio = TerritorioSeed.Municipios()[14].Id;
    private static readonly Guid Otro = TerritorioSeed.Municipios()[13].Id;

    private sealed record Escenario(
        Guid Producto, Guid Aqui, Guid Fuera, Guid Cerrada, UsuarioFalso Ciudadano, UsuarioFalso Bloqueado);

    /// <summary>Un medicamento que no hay en ninguna farmacia: una en el municipio, otra fuera y otra cerrada.</summary>
    private async Task<Escenario> Preparar()
    {
        var s = "y" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();
        var producto = new Producto
        {
            Codigo = $"P-{s}",
            Nombre = $"Producto {s}",
            Concentracion = "500 mg",
            Tipo = TipoProducto.Medicamento,
            Categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento },
            Activo = true,
        };
        Farmacia Farmacia(string sufijo, Guid municipio, EstadoUnidad estado = EstadoUnidad.Activa) => new()
        {
            Codigo = $"F-{s}{sufijo}",
            Nombre = $"Farmacia {s}{sufijo}",
            Direccion = "Calle 1",
            MunicipioId = municipio,
            Ubicacion = new Point(-82.40, 23.10) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = estado,
        };
        var aqui = Farmacia("a", Municipio);
        var fuera = Farmacia("b", Otro);
        var cerrada = Farmacia("c", Municipio, EstadoUnidad.CerradaTemporalmente);
        Usuario Ciudadano(string nombre, EstadoUsuario estado) => new()
        {
            Correo = $"{nombre}-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = nombre,
            Apellidos = "Ruiz",
            Rol = RolUsuario.Ciudadano,
            Estado = estado,
        };
        var ciudadano = Ciudadano("elena", EstadoUsuario.Activo);
        var bloqueado = Ciudadano("luis", EstadoUsuario.Bloqueado);
        db.AddRange(producto, aqui, fuera, cerrada, ciudadano, bloqueado);
        await db.SaveChangesAsync();
        return new Escenario(producto.Id, aqui.Id, fuera.Id, cerrada.Id,
            new UsuarioFalso { Id = ciudadano.Id, Rol = RolUsuario.Ciudadano },
            new UsuarioFalso { Id = bloqueado.Id, Rol = RolUsuario.Ciudadano });
    }

    private async Task Llega(Guid farmacia, Guid producto, int cantidad = 10, int dias = 300)
    {
        await using var db = bd.CrearContexto();
        db.Inventarios.Add(new Inventario
        {
            FarmaciaId = farmacia,
            ProductoId = producto,
            Cantidad = cantidad,
            UltimaActualizacionEn = Ahora.UtcDateTime,
            Lotes = [new LoteInventario { Codigo = "L", Cantidad = cantidad, FechaVencimiento = Hoy.AddDays(dias) }],
        });
        await db.SaveChangesAsync();
    }

    private async Task<AvisoLlegadaDto> Pedir(UsuarioFalso quien, Guid producto, Guid? municipio = null)
    {
        var comando = new CrearAvisoLlegadaCommand(new CrearAvisoLlegadaRequest(producto, municipio));
        await new CrearAvisoLlegadaValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new CrearAvisoLlegadaHandler(db, quien, new RelojFijo(Ahora)).Handle(comando, default);
    }

    private async Task Revisar()
    {
        await using var db = bd.CrearContexto();
        await new RevisarAvisosLlegadaHandler(db, new RelojFijo(Ahora)).Handle(new RevisarAvisosLlegadaCommand(), default);
    }

    private async Task<IReadOnlyList<AvisoLlegadaDto>> Avisos(UsuarioFalso quien)
    {
        await using var db = bd.CrearContexto();
        return await new ListarAvisosLlegadaHandler(db, quien, new RelojFijo(Ahora))
            .Handle(new ListarAvisosLlegadaQuery(), default);
    }

    private async Task<List<Notificacion>> Notificaciones(UsuarioFalso quien)
    {
        await using var db = bd.CrearContexto();
        return await db.Notificaciones.AsNoTracking().Where(n => n.UsuarioId == quien.Id).ToListAsync();
    }

    [Fact]
    public async Task Avisa_cuando_llega_al_municipio_y_el_aviso_queda_cumplido()
    {
        var e = await Preparar();
        var aviso = await Pedir(e.Ciudadano, e.Producto, Municipio);
        Assert.True(aviso.Activo);
        Assert.StartsWith("Producto y", aviso.Nombre);
        Assert.NotNull(aviso.Municipio);

        // Pedirlo otra vez no crea otro
        Assert.Equal(aviso.Id, (await Pedir(e.Ciudadano, e.Producto, Municipio)).Id);

        // Fuera del municipio, cerrada o vencido no cuenta
        await Llega(e.Fuera, e.Producto);
        await Llega(e.Cerrada, e.Producto);
        await Llega(e.Aqui, e.Producto, dias: -1);
        await Revisar();
        Assert.True(Assert.Single(await Avisos(e.Ciudadano)).Activo);
        Assert.Empty(await Notificaciones(e.Ciudadano));

        // Llega un lote bueno a la del municipio
        await using (var db = bd.CrearContexto())
            await db.Inventarios.Where(i => i.FarmaciaId == e.Aqui && i.ProductoId == e.Producto)
                .ExecuteUpdateAsync(s => s.SetProperty(i => i.Cantidad, i => i.Cantidad + 5));
        await Revisar();

        var cumplido = Assert.Single(await Avisos(e.Ciudadano));
        Assert.False(cumplido.Activo);
        Assert.Equal(Ahora.UtcDateTime, cumplido.AvisadoEn);
        var notificacion = Assert.Single(await Notificaciones(e.Ciudadano));
        Assert.Equal(TipoNotificacion.DisponibilidadProducto, notificacion.Tipo);
        Assert.Equal($"Ya hay {aviso.Nombre} 500 mg", notificacion.Titulo);
        Assert.StartsWith("Llegó a Farmacia ", notificacion.Mensaje);
        Assert.Equal((AvisosLlegada.Referencia, aviso.Id), (notificacion.ReferenciaTipo, notificacion.ReferenciaId));

        // Ya cumplido: otra revisión no vuelve a avisar
        await Revisar();
        Assert.Single(await Notificaciones(e.Ciudadano));
    }

    [Fact]
    public async Task Sin_municipio_avisa_cuando_llega_a_cualquier_farmacia_y_no_avisa_a_cuentas_bloqueadas()
    {
        var e = await Preparar();
        await Pedir(e.Ciudadano, e.Producto);
        await Pedir(e.Bloqueado, e.Producto);

        await Llega(e.Fuera, e.Producto);
        await Revisar();

        Assert.False(Assert.Single(await Avisos(e.Ciudadano)).Activo);
        Assert.Single(await Notificaciones(e.Ciudadano));
        Assert.True(Assert.Single(await Avisos(e.Bloqueado)).Activo);
        Assert.Empty(await Notificaciones(e.Bloqueado));
    }

    [Fact]
    public async Task Solo_se_pide_para_lo_que_no_hay_y_cada_uno_cancela_los_suyos()
    {
        var e = await Preparar();
        await Llega(e.Fuera, e.Producto);

        // Hay fuera: en todo el país ya no se puede pedir, en el municipio sí
        await Assert.ThrowsAsync<ConflictoException>(() => Pedir(e.Ciudadano, e.Producto));
        var aviso = await Pedir(e.Ciudadano, e.Producto, Municipio);

        await Assert.ThrowsAsync<NoEncontradoException>(() => Pedir(e.Ciudadano, Guid.NewGuid()));
        await Assert.ThrowsAsync<ValidationException>(() => Pedir(e.Ciudadano, Guid.Empty));
        await Assert.ThrowsAsync<ProhibidoException>(() =>
            Pedir(new UsuarioFalso { Rol = RolUsuario.PersonalFarmacia }, e.Producto, Municipio));

        await using (var db = bd.CrearContexto())
        {
            await Assert.ThrowsAsync<NoEncontradoException>(() =>
                new CancelarAvisoLlegadaHandler(db, e.Bloqueado).Handle(new CancelarAvisoLlegadaCommand(aviso.Id), default));
            await new CancelarAvisoLlegadaHandler(db, e.Ciudadano).Handle(new CancelarAvisoLlegadaCommand(aviso.Id), default);
        }
        Assert.Empty(await Avisos(e.Ciudadano));
    }

    [Fact]
    public async Task Hay_un_maximo_de_avisos_esperando()
    {
        var e = await Preparar();
        await using (var db = bd.CrearContexto())
        {
            db.SuscripcionesAlerta.AddRange(Enumerable.Range(0, AvisosLlegada.MaximoActivos).Select(_ =>
                new SuscripcionAlerta { UsuarioId = e.Ciudadano.Id!.Value, ProductoId = e.Producto, MunicipioId = Otro }));
            await db.SaveChangesAsync();
        }

        await Assert.ThrowsAsync<NoProcesableException>(() => Pedir(e.Ciudadano, e.Producto, Municipio));
    }

    [Fact]
    public void El_mensaje_nombra_hasta_tres_farmacias()
    {
        Assert.Equal("Llegó a A (Plaza). Llama antes de ir: puede acabarse.",
            AvisosLlegada.Mensaje([("A", "Plaza")]));
        Assert.Equal("Llegó a 2 farmacias: A (Plaza) y B (Cerro). Llama antes de ir: puede acabarse.",
            AvisosLlegada.Mensaje([("A", "Plaza"), ("B", "Cerro")]));
        Assert.Equal("Llegó a 5 farmacias: A (P), B (P), C (P) y 2 más. Llama antes de ir: puede acabarse.",
            AvisosLlegada.Mensaje([("A", "P"), ("B", "P"), ("C", "P"), ("D", "P"), ("E", "P")]));
    }
}
