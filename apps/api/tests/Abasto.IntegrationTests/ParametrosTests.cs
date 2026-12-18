using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Alertas;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.Parametros;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class ParametrosTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private const string Verificada = "confianza.horasVerificada";
    private const string Desactualizada = "confianza.horasDesactualizada";
    private const string UmbralBajo = "stock.umbralBajoPct";

    private sealed record Escenario(Guid Farmacia, Guid Producto, UsuarioFalso Admin);

    /// <summary>Una farmacia con 30 de un producto sin mínimo y con máximo 100, confirmado hace 30 horas.</summary>
    private async Task<Escenario> Preparar()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();
        var farmacia = new Farmacia
        {
            Codigo = $"F-{s}",
            Nombre = $"Farmacia {s}",
            Direccion = "Calle 1",
            MunicipioId = TerritorioSeed.Municipios()[9].Id,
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
        var admin = new Usuario
        {
            Correo = $"admin-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Rosa",
            Apellidos = "Vidal",
            Rol = RolUsuario.Administrador,
            Estado = EstadoUsuario.Activo,
        };
        db.AddRange(farmacia, producto, admin, new Inventario
        {
            FarmaciaId = farmacia.Id,
            ProductoId = producto.Id,
            Cantidad = 30,
            Maximo = 100,
            UltimaActualizacionEn = Ahora.UtcDateTime.AddHours(-30),
            Lotes = [new LoteInventario { Codigo = "A", Cantidad = 30, FechaVencimiento = new DateOnly(2028, 1, 1) }],
        });
        await db.SaveChangesAsync();
        return new Escenario(farmacia.Id, producto.Id,
            new UsuarioFalso { Id = admin.Id, Rol = RolUsuario.Administrador });
    }

    private async Task<IReadOnlyList<ParametroDto>> Guardar(UsuarioFalso usuario, params (string Clave, int Valor)[] valores)
    {
        await using var db = bd.CrearContexto();
        return await new GuardarParametrosHandler(db, usuario, new RelojFijo(Ahora))
            .Handle(new GuardarParametrosCommand(valores.ToDictionary(v => v.Clave, v => v.Valor)), default);
    }

    /// <summary>La base es compartida: cada prueba deja los parámetros como estaban.</summary>
    private Task Restablecer(UsuarioFalso admin) =>
        Guardar(admin, (Verificada, 48), (Desactualizada, 168), (UmbralBajo, 20));

    private async Task<NivelConfianza> ConfianzaEnElPortal(Escenario e)
    {
        // El portal lista todas las farmacias, y la base de pruebas acumula muchas: se busca en cada página
        await using var db = bd.CrearContexto();
        for (var numero = 1; ; numero++)
        {
            var pagina = await new BuscarDisponibilidadHandler(db, new RelojFijo(Ahora)).Handle(
                new BuscarDisponibilidadQuery(
                    e.Producto, TerritorioSeed.Municipios()[9].Id, null, null, null, false, false, null, numero, 100),
                default);
            if (pagina.Items.FirstOrDefault(i => i.FarmaciaId == e.Farmacia) is { } fila) return fila.NivelConfianza;
            Assert.True(numero < pagina.TotalPaginas, "La farmacia no aparece en el portal.");
        }
    }

    [Fact]
    public async Task Con_un_plazo_nuevo_el_portal_muestra_desactualizado_lo_mas_viejo()
    {
        var e = await Preparar();
        try
        {
            Assert.Equal(NivelConfianza.Verificada, await ConfianzaEnElPortal(e));

            var guardados = await Guardar(e.Admin, (Verificada, 12), (Desactualizada, 24));

            Assert.Equal(NivelConfianza.Desactualizada, await ConfianzaEnElPortal(e));
            var plazo = guardados.Single(p => p.Clave == Desactualizada);
            Assert.Equal((24, "Rosa Vidal"), (plazo.Valor, plazo.ActualizadoPor));
            Assert.NotNull(plazo.ActualizadoEn);
            await using var db = bd.CrearContexto();
            var registro = await db.AuditLogs.Where(a => a.UsuarioId == e.Admin.Id && a.Accion == "PARAMETRO_ACTUALIZADO")
                .ToListAsync();
            Assert.Equal(2, registro.Count);
            Assert.Contains(registro, r => r.DatosAnteriores!.Contains("168") && r.DatosNuevos!.Contains("24"));
        }
        finally
        {
            await Restablecer(e.Admin);
        }
    }

    [Fact]
    public async Task Un_umbral_nuevo_pone_al_dia_las_alertas_en_el_momento()
    {
        var e = await Preparar();
        async Task<int> Alertas()
        {
            await using var db = bd.CrearContexto();
            return await db.AlertasTempranas.DeRuptura().CountAsync(a => a.FarmaciaId == e.Farmacia);
        }
        try
        {
            Assert.Equal(0, await Alertas());

            // 30 de un máximo de 100: con el 40 % ya es poca existencia
            await Guardar(e.Admin, (UmbralBajo, 40));
            Assert.Equal(1, await Alertas());

            await Guardar(e.Admin, (UmbralBajo, 20));
            Assert.Equal(0, await Alertas());
        }
        finally
        {
            await Restablecer(e.Admin);
        }
    }

    [Theory]
    [InlineData(Verificada, 0)]
    [InlineData(Desactualizada, 5000)]
    [InlineData(Desactualizada, 30)] // no puede ser menor que el plazo de verificado (48)
    [InlineData("prediccion.horizonteDias", 7)]
    public async Task Los_valores_sin_sentido_se_rechazan_sin_guardar_nada(string clave, int valor)
    {
        var e = await Preparar();

        var error = await Assert.ThrowsAsync<ValidationException>(() => Guardar(e.Admin, (clave, valor)));

        Assert.Contains(error.Errors, f => f.PropertyName == clave);
        await using var db = bd.CrearContexto();
        Assert.False(await db.AuditLogs.AnyAsync(a => a.UsuarioId == e.Admin.Id));
    }

    [Fact]
    public async Task Se_listan_solo_los_que_tienen_efecto_y_solo_el_administrador_los_cambia()
    {
        var e = await Preparar();
        await using (var db = bd.CrearContexto())
        {
            var lista = await new ListarParametrosHandler(db).Handle(new ListarParametrosQuery(), default);
            Assert.Equal(
                [Verificada, Desactualizada, UmbralBajo, "auth.maxIntentosFallidos", "auth.minutosBloqueo"],
                lista.Select(p => p.Clave));
            Assert.Equal(48, lista[0].Valor);
        }

        await Assert.ThrowsAsync<ProhibidoException>(() =>
            Guardar(new UsuarioFalso { Rol = RolUsuario.SupervisorMunicipal }, (Verificada, 24)));
    }
}
