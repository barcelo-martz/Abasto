using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Admin;
using Abasto.Application.Features.Cuenta;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class CiudadanosTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly Municipio Plaza = TerritorioSeed.Municipios()[1];
    private static readonly Municipio Playa = TerritorioSeed.Municipios()[0];

    private async Task<(Usuario Ciudadano, Usuario Admin, string Marca)> Preparar(
        EstadoUsuario estado = EstadoUsuario.Activo)
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();
        Usuario Cuenta(string nombre, RolUsuario rol) => new()
        {
            Correo = $"{nombre}-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Elena",
            Apellidos = $"Ruiz {s}",
            Rol = rol,
            Estado = rol == RolUsuario.Ciudadano ? estado : EstadoUsuario.Activo,
            ProvinciaId = Plaza.ProvinciaId,
            MunicipioId = Plaza.Id,
        };
        var ciudadano = Cuenta("ciudadano", RolUsuario.Ciudadano);
        var admin = Cuenta("admin", RolUsuario.Administrador);
        db.AddRange(ciudadano, admin, Cuenta("farmacia", RolUsuario.SupervisorMunicipal));
        db.RefreshTokens.Add(new RefreshToken
        {
            UsuarioId = ciudadano.Id,
            TokenHash = Guid.NewGuid().ToString("N"),
            ExpiraEn = Ahora.UtcDateTime.AddDays(7),
        });
        await db.SaveChangesAsync();
        return (ciudadano, admin, s);
    }

    private async Task<CiudadanoAdminDto> Cambiar(Usuario admin, Guid id, EstadoUsuario estado, string? motivo)
    {
        var comando = new CambiarEstadoCiudadanoCommand(id, new CambiarEstadoCiudadanoRequest(estado, motivo));
        await new CambiarEstadoCiudadanoValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new CambiarEstadoCiudadanoHandler(
                db, new UsuarioFalso { Id = admin.Id, Rol = RolUsuario.Administrador }, new RelojFijo(Ahora))
            .Handle(comando, default);
    }

    [Fact]
    public async Task El_administrador_ve_solo_ciudadanos_y_los_busca()
    {
        var (ciudadano, _, marca) = await Preparar();
        await using var db = bd.CrearContexto();

        var pagina = await new ListarCiudadanosHandler(db)
            .Handle(new ListarCiudadanosQuery(marca, null, 1, 20), default);

        var fila = Assert.Single(pagina.Items);
        Assert.Equal((ciudadano.Id, Plaza.Nombre, EstadoUsuario.Activo), (fila.Id, fila.Municipio, fila.Estado));
    }

    [Fact]
    public async Task Bloquear_cierra_sus_sesiones_y_queda_registrado_con_el_motivo()
    {
        var (ciudadano, admin, _) = await Preparar();

        await Assert.ThrowsAsync<ValidationException>(() =>
            Cambiar(admin, ciudadano.Id, EstadoUsuario.Bloqueado, " "));
        var bloqueado = await Cambiar(admin, ciudadano.Id, EstadoUsuario.Bloqueado, "Mensajes ofensivos");

        Assert.Equal(EstadoUsuario.Bloqueado, bloqueado.Estado);
        await using (var db = bd.CrearContexto())
        {
            Assert.All(await db.RefreshTokens.Where(t => t.UsuarioId == ciudadano.Id).ToListAsync(),
                t => Assert.NotNull(t.RevocadoEn));
            var registro = await db.AuditLogs.SingleAsync(a => a.EntidadId == ciudadano.Id);
            Assert.Equal("CIUDADANO_BLOQUEADO", registro.Accion);
            Assert.Contains("Mensajes ofensivos", registro.DatosNuevos);
        }

        Assert.Equal(EstadoUsuario.Activo, (await Cambiar(admin, ciudadano.Id, EstadoUsuario.Activo, null)).Estado);
        Assert.Equal(EstadoUsuario.Inactivo,
            (await Cambiar(admin, ciudadano.Id, EstadoUsuario.Inactivo, "Lo pidió la persona")).Estado);
    }

    [Fact]
    public async Task Una_cuenta_sin_verificar_no_se_activa_a_mano_y_el_personal_no_se_modera_aqui()
    {
        var (ciudadano, admin, _) = await Preparar(EstadoUsuario.PendienteVerificacion);

        await Assert.ThrowsAsync<ConflictoException>(() => Cambiar(admin, ciudadano.Id, EstadoUsuario.Activo, null));
        await Assert.ThrowsAsync<ValidationException>(() =>
            Cambiar(admin, ciudadano.Id, EstadoUsuario.PendienteVerificacion, "x"));
        await Assert.ThrowsAsync<NoEncontradoException>(() =>
            Cambiar(admin, admin.Id, EstadoUsuario.Bloqueado, "No es ciudadano"));
    }

    [Fact]
    public async Task El_ciudadano_edita_su_perfil_pero_no_el_correo()
    {
        var (ciudadano, admin, _) = await Preparar();
        var quien = new UsuarioFalso { Id = ciudadano.Id, Rol = RolUsuario.Ciudadano };
        async Task<PerfilDto> Guardar(UsuarioFalso usuario, Guid provincia, Guid municipio)
        {
            var comando = new ActualizarPerfilCommand(new ActualizarPerfilRequest(
                "  Elena María ", "Ruiz Pérez", " 5 123 4567 ", provincia, municipio));
            await new ActualizarPerfilValidator().ValidateAndThrowAsync(comando);
            await using var db = bd.CrearContexto();
            return await new ActualizarPerfilHandler(db, usuario).Handle(comando, default);
        }

        var perfil = await Guardar(quien, Playa.ProvinciaId, Playa.Id);

        Assert.Equal(("Elena María", "Ruiz Pérez", "5 123 4567", Playa.Id, ciudadano.Correo),
            (perfil.Nombres, perfil.Apellidos, perfil.Telefono, perfil.MunicipioId, perfil.Correo));
        Assert.Contains((await Assert.ThrowsAsync<ValidationException>(() =>
                Guardar(quien, Guid.NewGuid(), Playa.Id))).Errors,
            e => e.PropertyName == "municipioId");
        await Assert.ThrowsAsync<ProhibidoException>(() =>
            Guardar(new UsuarioFalso { Id = admin.Id, Rol = RolUsuario.Administrador }, Plaza.ProvinciaId, Plaza.Id));
    }
}
