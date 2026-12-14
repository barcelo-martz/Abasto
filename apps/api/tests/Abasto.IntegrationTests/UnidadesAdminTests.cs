using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.Unidades;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class UnidadesAdminTests(BaseDatosFixture bd)
{
    // Martes 1 de diciembre de 2026, 10:00 en Cuba
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly Municipio Playa = TerritorioSeed.Municipios()[0];
    private static readonly Municipio Cerro = TerritorioSeed.Municipios()[9];

    private static string S() => "x" + Guid.NewGuid().ToString("N")[..7];

    private static GuardarFarmaciaRequest Farmacia(string s, Guid? almacenId = null) => new(
        $"f-{s}", $"Farmacia {s}", "Calle 1", null, EstadoUnidad.Activa, Playa.Id, 23.12, -82.43,
        TipoPropiedadFarmacia.Estatal, almacenId, false,
        [
            new(DiaSemana.Lunes, null, null, true),
            new(DiaSemana.Martes, new TimeOnly(8, 0), new TimeOnly(17, 0), false),
        ]);

    private static GuardarAlmacenRequest Almacen(string s) => new(
        $"al-{s}", $"Almacén {s}", "Calle 2", " 7 555 1234 ", EstadoUnidad.Activa, Cerro.Id, 23.11, -82.38);

    private async Task<UsuarioFalso> Administrador()
    {
        await using var db = bd.CrearContexto();
        var usuario = new Usuario
        {
            Correo = $"unidades-{S()}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Ana",
            Apellidos = "Ruiz",
            Rol = RolUsuario.Administrador,
            Estado = EstadoUsuario.Activo,
        };
        db.Add(usuario);
        await db.SaveChangesAsync();
        return new UsuarioFalso { Id = usuario.Id, Rol = RolUsuario.Administrador };
    }

    private async Task<FarmaciaAdminDto> Guardar(GuardarFarmaciaRequest datos, Guid? id = null)
    {
        var comando = new GuardarFarmaciaCommand(id, datos);
        await new GuardarFarmaciaValidator().ValidateAndThrowAsync(comando);
        var usuario = await Administrador();
        await using var db = bd.CrearContexto();
        return await new GuardarFarmaciaHandler(db, usuario).Handle(comando, default);
    }

    private async Task<AlmacenAdminDto> Guardar(GuardarAlmacenRequest datos, Guid? id = null)
    {
        var comando = new GuardarAlmacenCommand(id, datos);
        await new GuardarAlmacenValidator().ValidateAndThrowAsync(comando);
        var usuario = await Administrador();
        await using var db = bd.CrearContexto();
        return await new GuardarAlmacenHandler(db, usuario).Handle(comando, default);
    }

    private async Task<IReadOnlyList<FarmaciaDirectorioDto>> Directorio(string consulta, bool abierta = true)
    {
        await using var db = bd.CrearContexto();
        return (await new BuscarFarmaciasHandler(db, new RelojFijo(Ahora)).Handle(
            new BuscarFarmaciasQuery(consulta, null, null, null, EstadoUnidad.Activa, abierta, 1, 20), default)).Items;
    }

    private static async Task RechazaCampo(string campo, Func<Task> accion)
    {
        var error = await Assert.ThrowsAsync<ValidationException>(accion);
        Assert.Contains(error.Errors, e => e.PropertyName == campo);
    }

    [Fact]
    public async Task Una_farmacia_nueva_aparece_en_el_directorio_con_ubicacion_municipio_y_horario()
    {
        var s = S();
        var almacen = await Guardar(Almacen(s));

        var creada = await Guardar(Farmacia(s, almacen.Id));

        Assert.Equal($"F-{s}".ToUpperInvariant(), creada.Codigo);
        Assert.Equal((23.12, -82.43), (creada.Latitud, creada.Longitud));
        Assert.Equal($"Almacén {s}", creada.Almacen);
        var publica = Assert.Single(await Directorio(s));
        Assert.Equal("Playa", publica.Municipio);
        Assert.Equal(23.12, publica.Latitud, 6);
        await using var db = bd.CrearContexto();
        Assert.True(await db.AuditLogs.AnyAsync(a => a.EntidadId == creada.Id && a.Accion == "FARMACIA_CREADA"));
    }

    [Fact]
    public async Task Un_almacen_guarda_municipio_provincia_y_ubicacion()
    {
        var s = S();

        var creado = await Guardar(Almacen(s));

        Assert.Equal((Cerro.Id, "Cerro"), (creado.MunicipioId!.Value, creado.Municipio));
        Assert.Equal("La Habana", creado.Provincia);
        Assert.Equal("7 555 1234", creado.Telefono);
        Assert.Equal((23.11, -82.38), (creado.Latitud!.Value, creado.Longitud!.Value));
    }

    [Fact]
    public async Task Un_almacen_antiguo_sin_municipio_se_lista_y_se_completa_al_editarlo()
    {
        var s = S();
        var antiguo = new Almacen
        {
            Codigo = $"AL-{s}",
            Nombre = "Antiguo",
            Direccion = "Calle 3",
            ProvinciaId = Playa.ProvinciaId,
            Estado = EstadoUnidad.Activa,
        };
        await using (var db = bd.CrearContexto())
        {
            db.Add(antiguo);
            await db.SaveChangesAsync();
            var lista = await new ListarAlmacenesAdminHandler(db).Handle(new ListarAlmacenesAdminQuery(), default);
            var dto = Assert.Single(lista, a => a.Id == antiguo.Id);
            Assert.Null(dto.Municipio);
            Assert.Null(dto.Latitud);
        }

        Assert.Equal("Cerro", (await Guardar(Almacen(s), antiguo.Id)).Municipio);
    }

    [Fact]
    public async Task Rechaza_codigos_repetidos_y_datos_invalidos()
    {
        var s = S();
        await Guardar(Farmacia(s));
        await Guardar(Almacen(s));

        await RechazaCampo("codigo", () => Guardar(Farmacia(s) with { Nombre = "Otra" }));
        await RechazaCampo("codigo", () => Guardar(Almacen(s) with { Nombre = "Otro" }));

        var datos = Farmacia(S());
        await RechazaCampo("municipioId", () => Guardar(datos with { MunicipioId = null }));
        await RechazaCampo("municipioId", () => Guardar(datos with { MunicipioId = Guid.NewGuid() }));
        await RechazaCampo("latitud", () => Guardar(datos with { Latitud = null }));
        await RechazaCampo("latitud", () => Guardar(datos with { Latitud = -82.43, Longitud = 23.12 }));
        await RechazaCampo("longitud", () => Guardar(datos with { Longitud = 82.43 }));
        await RechazaCampo("almacenId", () => Guardar(datos with { AlmacenId = Guid.NewGuid() }));
        await RechazaCampo("horarios", () => Guardar(datos with
        {
            Horarios = [new(DiaSemana.Lunes, new TimeOnly(8, 0), null, false)],
        }));
        await RechazaCampo("horarios", () => Guardar(datos with
        {
            Horarios = [new(DiaSemana.Lunes, null, null, true), new(DiaSemana.Lunes, null, null, true)],
        }));
        await Assert.ThrowsAsync<NoEncontradoException>(() => Guardar(datos, Guid.NewGuid()));
    }

    [Fact]
    public async Task Editar_sustituye_el_horario_y_desactivar_la_quita_del_directorio()
    {
        var s = S();
        var creada = await Guardar(Farmacia(s));

        var editada = await Guardar(Farmacia(s) with
        {
            Horarios =
            [
                new(DiaSemana.Martes, null, null, true),
                new(DiaSemana.Viernes, new TimeOnly(20, 0), new TimeOnly(6, 0), false),
            ],
        }, creada.Id);

        Assert.Equal(
            [DiaSemana.Martes, DiaSemana.Viernes], editada.Horarios.Select(h => h.DiaSemana).Order());
        Assert.Null(editada.Horarios.Single(h => h.DiaSemana == DiaSemana.Martes).AbreA);
        Assert.Empty(await Directorio(s));
        Assert.Single(await Directorio(s, abierta: false));

        await Guardar(Farmacia(s) with { Estado = EstadoUnidad.Inactiva, Horarios = [] }, creada.Id);
        Assert.Empty(await Directorio(s, abierta: false));
    }

    [Fact]
    public async Task No_se_desactiva_un_almacen_que_todavia_abastece_farmacias()
    {
        var s = S();
        var almacen = await Guardar(Almacen(s));
        var farmacia = await Guardar(Farmacia(s, almacen.Id));
        var inactivo = Almacen(s) with { Estado = EstadoUnidad.Inactiva };

        await RechazaCampo("estado", () => Guardar(inactivo, almacen.Id));
        Assert.Equal(1, (await Guardar(Almacen(s) with { Estado = EstadoUnidad.CerradaTemporalmente }, almacen.Id)).Farmacias);

        var cerrada = Farmacia(s, almacen.Id) with { Estado = EstadoUnidad.Inactiva };
        await Guardar(cerrada, farmacia.Id);
        Assert.Equal(EstadoUnidad.Inactiva, (await Guardar(inactivo, almacen.Id)).Estado);

        // Sigue editable, pero no se puede reabrir ni asignar a otra un almacén inactivo
        await Guardar(cerrada with { Nombre = "Corregida" }, farmacia.Id);
        await RechazaCampo("almacenId", () => Guardar(Farmacia(s, almacen.Id), farmacia.Id));
        await RechazaCampo("almacenId", () => Guardar(Farmacia(S(), almacen.Id)));
    }
}
