using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Recetas;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class RecetasTests(BaseDatosFixture bd)
{
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10];

    private sealed class LectorFalso(Func<string> leer) : ILectorReceta
    {
        public string Proveedor => "FALSO";
        public int Lecturas { get; private set; }

        public Task<string> LeerTextoAsync(byte[] imagen, string tipoContenido, CancellationToken ct)
        {
            Lecturas++;
            Assert.Equal("image/jpeg", tipoContenido);
            return Task.FromResult(leer());
        }

        public Task<bool> EstaDisponibleAsync(CancellationToken ct) => Task.FromResult(true);
    }

    private sealed record Catalogo(string Nombre, Guid De10, Guid De20, Guid Inactivo);

    /// <summary>Un medicamento con un nombre que no existe en ningún otro sitio, en dos concentraciones.</summary>
    private async Task<Catalogo> Preparar()
    {
        var s = Guid.NewGuid().ToString("N")[..6];
        var nombre = $"Zolprimetina{s}";
        await using var db = bd.CrearContexto();
        var categoria = new Categoria { Nombre = $"Categoría receta {s}", TipoProducto = TipoProducto.Medicamento };
        Producto Nuevo(string sufijo, string? concentracion, bool activo = true, string? nombreProducto = null) => new()
        {
            Codigo = $"R-{s}{sufijo}",
            Nombre = nombreProducto ?? nombre,
            Concentracion = concentracion,
            Tipo = TipoProducto.Medicamento,
            Categoria = categoria,
            Activo = activo,
        };
        var de10 = Nuevo("a", "10 mg");
        var de20 = Nuevo("b", "20 mg");
        var inactivo = Nuevo("c", null, activo: false, nombreProducto: $"Quetrafenol{s}");
        db.AddRange(categoria, de10, de20, inactivo);
        await db.SaveChangesAsync();
        return new Catalogo(nombre, de10.Id, de20.Id, inactivo.Id);
    }

    private async Task<LecturaRecetaDto> Leer(ILectorReceta lector, byte[]? imagen = null)
    {
        var comando = new LeerRecetaCommand(imagen ?? Jpeg);
        await new LeerRecetaValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new LeerRecetaHandler(db, lector, new RelojFijo(DateTimeOffset.UtcNow)).Handle(comando, default);
    }

    [Fact]
    public async Task Devuelve_los_medicamentos_reconocidos_sin_guardar_nada()
    {
        var c = await Preparar();
        var lecturasAntes = await ContarLecturas();

        var lectura = await Leer(new LectorFalso(() => $"""
            Paciente: Ana Rodríguez
            1. {c.Nombre.ToUpperInvariant()} 20 mg tab #30
            2. {c.Nombre[..^1]} 10mg
            Quetrafenol{c.Nombre[^6..]} 1 frasco
            """));

        Assert.Equal("FALSO", lectura.Proveedor);
        Assert.Contains("Ana Rodríguez", lectura.TextoLeido);
        // El inactivo no se sugiere; la errata de la segunda línea se tolera
        Assert.Collection(lectura.Medicamentos,
            m =>
            {
                Assert.Equal($"1. {c.Nombre.ToUpperInvariant()} 20 mg tab #30", m.Linea);
                Assert.Equal(1m, m.Confianza);
                Assert.Equal([c.De20, c.De10], m.Opciones.Select(o => o.Id));
                Assert.Equal("20 mg", m.Opciones[0].Concentracion);
                Assert.Equal(0, m.Opciones[0].FarmaciasConExistencia);
            },
            m =>
            {
                Assert.Equal([c.De10, c.De20], m.Opciones.Select(o => o.Id));
                Assert.InRange(m.Confianza, 0.9m, 0.99m);
            });
        Assert.Equal(lecturasAntes, await ContarLecturas());
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ~~ | . \n 1 ")]
    public async Task Una_foto_ilegible_se_informa_para_escribir_a_mano(string texto)
    {
        var error = await Assert.ThrowsAsync<NoProcesableException>(() => Leer(new LectorFalso(() => texto)));

        Assert.Equal(422, error.Estado);
        Assert.Contains("escribe los medicamentos", error.Message);
    }

    [Fact]
    public async Task Si_el_lector_no_responde_se_informa_para_escribir_a_mano()
    {
        var error = await Assert.ThrowsAsync<ServicioNoDisponibleException>(() => Leer(new LectorFalso(
            () => throw new LectorRecetaNoDisponibleException("caído"))));

        Assert.Equal(503, error.Estado);
        Assert.Contains("Escribe los medicamentos a mano", error.Message);
    }

    [Fact]
    public async Task Una_receta_sin_medicamentos_conocidos_devuelve_la_lista_vacia()
    {
        var lectura = await Leer(new LectorFalso(() => "Reposo relativo por tres días"));

        Assert.Empty(lectura.Medicamentos);
    }

    [Fact]
    public async Task Solo_acepta_imagenes_y_no_las_manda_a_leer_si_no_lo_son()
    {
        var lector = new LectorFalso(() => "texto");

        var error = await Assert.ThrowsAsync<ValidationException>(() => Leer(lector, "%PDF-1.7"u8.ToArray()));

        Assert.Equal("imagen", Assert.Single(error.Errors).PropertyName);
        Assert.Equal(0, lector.Lecturas);
    }

    private async Task<int> ContarLecturas()
    {
        await using var db = bd.CrearContexto();
        return await db.Set<LecturaReceta>().CountAsync();
    }
}
