using System.Net;
using System.Text;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Features.Recetas;
using Abasto.Infrastructure.Recetas;

namespace Abasto.UnitTests;

public class CotejadorRecetaTests
{
    private static readonly ProductoCotejable Amoxicilina500 =
        new(Guid.NewGuid(), "Amoxicilina", null, "500 mg", ["Amoxicilina"]);
    private static readonly ProductoCotejable Amoxicilina250 =
        new(Guid.NewGuid(), "Amoxicilina", "Amoxil", "250 mg/5 mL", ["Amoxicilina"]);
    private static readonly ProductoCotejable Enalapril =
        new(Guid.NewGuid(), "Enalapril", null, "10 mg", ["Maleato de enalapril"]);
    private static readonly ProductoCotejable AcidoFolico =
        new(Guid.NewGuid(), "Ácido fólico", null, "5 mg", ["Ácido fólico"]);
    private static readonly ProductoCotejable Dipirona =
        new(Guid.NewGuid(), "Duralgina", null, "300 mg", ["Metamizol"]);

    private static readonly ProductoCotejable[] Catalogo = [Amoxicilina500, Amoxicilina250, Enalapril, AcidoFolico, Dipirona];

    [Fact]
    public void Reconoce_los_medicamentos_y_descarta_el_resto_de_la_receta()
    {
        const string texto = """
            Policlínico 19 de Abril — Receta médica
            Paciente: Juan Pérez Edad: 54
            1. Amoxicilina 500 mg cápsulas 420
            1 cáp c/8h x 7 días
            2. Enalapril 10 mg tab 430
            Dr. R. Gómez Reg. 12345
            """;

        var reconocidos = CotejadorReceta.Cotejar(texto, Catalogo);

        Assert.Collection(reconocidos,
            r =>
            {
                Assert.Equal("1. Amoxicilina 500 mg cápsulas 420", r.Linea);
                Assert.Equal([Amoxicilina500.Id, Amoxicilina250.Id], r.Opciones);
                Assert.Equal(1m, r.Confianza);
            },
            r => Assert.Equal(Enalapril.Id, r.Opciones[0]));
    }

    [Fact]
    public void Tolera_los_errores_de_lectura_y_avisa_con_menos_confianza()
    {
        var reconocido = Assert.Single(CotejadorReceta.Cotejar("Amoxicilna 250 mg/5 mL susp", Catalogo));

        Assert.Equal(Amoxicilina250.Id, reconocido.Opciones[0]);
        Assert.True(reconocido.Confianza < CotejadorReceta.ConfianzaSegura + 0.1m);
        Assert.True(reconocido.Confianza > 0.8m);
    }

    [Fact]
    public void Una_concentracion_que_no_existe_baja_la_confianza()
    {
        var reconocido = Assert.Single(CotejadorReceta.Cotejar("Enalapril 20 mg", Catalogo));

        Assert.Equal(Enalapril.Id, reconocido.Opciones[0]);
        Assert.True(reconocido.Confianza < CotejadorReceta.ConfianzaSegura);
    }

    [Theory]
    [InlineData("ACIDO FOLICO 5mg", "Ácido fólico")]
    [InlineData("Metamizol 300 mg 1 amp", "Duralgina")]
    [InlineData("Amoxil susp", "Amoxicilina")]
    public void Reconoce_sin_acentos_por_principio_activo_y_por_nombre_comercial(string linea, string nombre)
    {
        var reconocido = Assert.Single(CotejadorReceta.Cotejar(linea, Catalogo));

        Assert.Equal(nombre, Catalogo.Single(p => p.Id == reconocido.Opciones[0]).Nombre);
    }

    [Fact]
    public void No_confunde_palabras_cortas_ni_repite_un_medicamento()
    {
        var reconocidos = CotejadorReceta.Cotejar("""
            Enalapril 10 mg
            enalapril 10mg (repetir)
            Amox
            Acido
            """, Catalogo);

        Assert.Equal(Enalapril.Id, Assert.Single(reconocidos).Opciones[0]);
    }
}

public class FormatoImagenTests
{
    [Theory]
    [InlineData(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0 }, "image/jpeg")]
    [InlineData(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0 }, "image/png")]
    [InlineData(new byte[] { 0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 0 }, "image/webp")]
    [InlineData(new byte[] { 0x25, 0x50, 0x44, 0x46, 0x2D }, null)]
    [InlineData(new byte[] { 0xFF }, null)]
    public void Reconoce_el_tipo_por_su_contenido(byte[] datos, string? tipo) =>
        Assert.Equal(tipo, FormatoImagen.Detectar(datos));
}

public class LectorRecetaExternoTests
{
    private sealed class ServidorFalso(Func<HttpRequestMessage, Task<HttpResponseMessage>> responder) : HttpMessageHandler
    {
        public string? Cuerpo { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage peticion, CancellationToken ct)
        {
            Cuerpo = peticion.Content is null ? null : await peticion.Content.ReadAsStringAsync(ct);
            return await responder(peticion);
        }
    }

    private static (LectorRecetaExterno, ServidorFalso) Lector(Func<HttpRequestMessage, Task<HttpResponseMessage>> responder)
    {
        var servidor = new ServidorFalso(responder);
        return (new LectorRecetaExterno(new HttpClient(servidor) { BaseAddress = new Uri("http://ocr/") }), servidor);
    }

    private static HttpResponseMessage Json(string json, HttpStatusCode estado = HttpStatusCode.OK) =>
        new(estado) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    [Fact]
    public async Task Envia_la_imagen_en_español_y_devuelve_el_texto()
    {
        Uri? destino = null;
        var (lector, servidor) = Lector(p =>
        {
            destino = p.RequestUri;
            return Task.FromResult(Json("""{"data":{"exit":{"code":0,"signal":null},"stdout":"Enalapril 10 mg\n","stderr":""}}"""));
        });

        var texto = await lector.LeerTextoAsync([0xFF, 0xD8, 0xFF], "image/jpeg", default);

        Assert.Equal("Enalapril 10 mg\n", texto);
        Assert.Equal("http://ocr/tesseract", destino?.ToString());
        Assert.Contains("""{"languages":["spa"]}""", servidor.Cuerpo);
        Assert.Contains("image/jpeg", servidor.Cuerpo);
    }

    [Fact]
    public async Task Una_imagen_que_Tesseract_no_abre_se_lee_como_vacia()
    {
        var (lector, _) = Lector(_ => Task.FromResult(Json("""{"data":{"exit":{"code":1},"stdout":""}}""")));
        Assert.Equal("", await lector.LeerTextoAsync([1], "image/png", default));

        var (rechazo, _) = Lector(_ => Task.FromResult(Json("{}", HttpStatusCode.BadRequest)));
        Assert.Equal("", await rechazo.LeerTextoAsync([1], "image/png", default));
    }

    [Fact]
    public async Task Comprueba_si_el_servicio_responde_sin_lanzar_errores()
    {
        Uri? destino = null;
        var (vivo, _) = Lector(p =>
        {
            destino = p.RequestUri;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK));
        });
        Assert.True(await vivo.EstaDisponibleAsync(default));
        Assert.Equal("http://ocr/.well-known/health/live", destino?.ToString());

        var (caido, _) = Lector(_ => throw new HttpRequestException("rechazada"));
        Assert.False(await caido.EstaDisponibleAsync(default));

        var (enfermo, _) = Lector(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable)));
        Assert.False(await enfermo.EstaDisponibleAsync(default));
    }

    [Fact]
    public async Task Si_el_servicio_falla_avisa_que_no_esta_disponible()
    {
        var (caido, _) = Lector(_ => throw new HttpRequestException("rechazada"));
        await Assert.ThrowsAsync<LectorRecetaNoDisponibleException>(() => caido.LeerTextoAsync([1], "image/png", default));

        var (error, _) = Lector(_ => Task.FromResult(Json("{}", HttpStatusCode.BadGateway)));
        await Assert.ThrowsAsync<LectorRecetaNoDisponibleException>(() => error.LeerTextoAsync([1], "image/png", default));

        var (lento, _) = Lector(_ => throw new TaskCanceledException("tiempo agotado"));
        await Assert.ThrowsAsync<LectorRecetaNoDisponibleException>(() => lento.LeerTextoAsync([1], "image/png", default));
    }
}
