using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Contacto;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class ContactoTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);

    private async Task<string> Enviar(
        string contacto, string mensaje = "No encuentro mi medicamento en el buscador.", UsuarioFalso? quien = null,
        string? sitioWeb = null, string? nombre = null)
    {
        // El asunto distingue los mensajes de cada prueba en la base compartida
        var asunto = "Prueba " + Guid.NewGuid().ToString("N")[..8];
        var comando = new EnviarMensajeContactoCommand(new EnviarMensajeContactoRequest(
            nombre ?? "  Elena Ruiz ", contacto, asunto, mensaje, sitioWeb));
        await new EnviarMensajeContactoValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        await new EnviarMensajeContactoHandler(db, quien ?? new UsuarioFalso { Id = null }).Handle(comando, default);
        return asunto;
    }

    private async Task<Usuario> Administrador()
    {
        await using var db = bd.CrearContexto();
        var admin = new Usuario
        {
            Correo = $"admin-{Guid.NewGuid():N}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Rosa",
            Apellidos = "Vidal",
            Rol = RolUsuario.Administrador,
            Estado = EstadoUsuario.Activo,
        };
        db.Usuarios.Add(admin);
        await db.SaveChangesAsync();
        return admin;
    }

    private async Task<List<MensajeContactoDto>> Bandeja(EstadoMensajeContacto? estado = null)
    {
        await using var db = bd.CrearContexto();
        return (await new ListarMensajesContactoHandler(db)
            .Handle(new ListarMensajesContactoQuery(estado, 1, 100), default)).Items.ToList();
    }

    private async Task<MensajeContactoDto> Cambiar(
        Usuario admin, Guid id, EstadoMensajeContacto estado, string? respuesta = null)
    {
        var comando = new CambiarEstadoMensajeCommand(id, new CambiarEstadoMensajeRequest(estado, respuesta));
        await new CambiarEstadoMensajeValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new CambiarEstadoMensajeHandler(
                db, new UsuarioFalso { Id = admin.Id, Rol = RolUsuario.Administrador }, new RelojFijo(Ahora))
            .Handle(comando, default);
    }

    [Fact]
    public async Task Un_mensaje_enviado_llega_nuevo_a_la_bandeja_y_primero()
    {
        var anterior = await Enviar("elena@correo.cu");
        var asunto = await Enviar("+53 5 123 4567");

        var bandeja = await Bandeja();
        var mio = bandeja.First(m => m.Asunto == asunto || m.Asunto == anterior);
        Assert.Equal(asunto, mio.Asunto);
        Assert.Equal(("Elena Ruiz", "+53 5 123 4567", EstadoMensajeContacto.Nuevo, false),
            (mio.Nombre, mio.Contacto, mio.Estado, mio.Registrado));
        Assert.Contains(await Bandeja(EstadoMensajeContacto.Nuevo), m => m.Id == mio.Id);
    }

    [Theory]
    [InlineData("A", "elena@correo.cu", "Mensaje suficiente", "nombre")]
    [InlineData("Elena", "", "Mensaje suficiente", "contacto")]
    [InlineData("Elena", "elena@", "Mensaje suficiente", "contacto")]
    [InlineData("Elena", "1234", "Mensaje suficiente", "contacto")]
    [InlineData("Elena", "elena@correo.cu", "corto", "mensaje")]
    public async Task Los_datos_incompletos_se_rechazan(string nombre, string contacto, string mensaje, string campo) =>
        Assert.Contains(
            (await Assert.ThrowsAsync<ValidationException>(() => Enviar(contacto, mensaje, nombre: nombre))).Errors,
            e => e.PropertyName == campo);

    [Fact]
    public async Task Un_ciudadano_con_sesion_queda_identificado_y_un_robot_no_guarda_nada()
    {
        var ciudadano = await Administrador(); // cualquier cuenta sirve para enlazarlo
        var asunto = await Enviar("elena@correo.cu", quien: new UsuarioFalso { Id = ciudadano.Id, Rol = RolUsuario.Ciudadano });
        var robot = await Enviar("robot@spam.com", sitioWeb: "http://spam.example");

        var bandeja = await Bandeja();
        Assert.True(bandeja.Single(m => m.Asunto == asunto).Registrado);
        Assert.DoesNotContain(bandeja, m => m.Asunto == robot);
    }

    [Fact]
    public async Task El_administrador_lo_lee_lo_responde_y_lo_archiva()
    {
        var admin = await Administrador();
        var asunto = await Enviar("elena@correo.cu");
        var id = (await Bandeja()).Single(m => m.Asunto == asunto).Id;

        Assert.Equal(EstadoMensajeContacto.Leido, (await Cambiar(admin, id, EstadoMensajeContacto.Leido)).Estado);
        Assert.Contains((await Assert.ThrowsAsync<ValidationException>(
                () => Cambiar(admin, id, EstadoMensajeContacto.Respondido, " "))).Errors,
            e => e.PropertyName == "respuesta");
        await Assert.ThrowsAsync<ValidationException>(() => Cambiar(admin, id, EstadoMensajeContacto.Nuevo));

        var respondido = await Cambiar(admin, id, EstadoMensajeContacto.Respondido, "Le escribimos por correo.");
        Assert.Equal(("Le escribimos por correo.", "Rosa Vidal", Ahora.UtcDateTime),
            (respondido.Respuesta, respondido.RespondidoPor, respondido.RespondidoEn));

        // Volver a abrirlo no le quita el estado
        Assert.Equal(EstadoMensajeContacto.Respondido, (await Cambiar(admin, id, EstadoMensajeContacto.Leido)).Estado);
        Assert.Equal(EstadoMensajeContacto.Archivado, (await Cambiar(admin, id, EstadoMensajeContacto.Archivado)).Estado);
        Assert.DoesNotContain(await Bandeja(EstadoMensajeContacto.Nuevo), m => m.Id == id);

        await Assert.ThrowsAsync<NoEncontradoException>(
            () => Cambiar(admin, Guid.NewGuid(), EstadoMensajeContacto.Leido));
    }
}
