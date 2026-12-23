using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Abasto.IntegrationTests;

/// <summary>Cabeceras de seguridad y límite de intentos sin cuenta (RNF-10), probados por HTTP.</summary>
public class SeguridadHttpTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Theory]
    [InlineData("/health")]
    [InlineData("/api/no-existe")] // también en las respuestas de error
    public async Task Toda_respuesta_lleva_las_cabeceras_de_seguridad(string ruta)
    {
        var respuesta = await factory.CreateClient().GetAsync(ruta);

        Assert.Equal("nosniff", Cabecera(respuesta, "X-Content-Type-Options"));
        Assert.Equal("DENY", Cabecera(respuesta, "X-Frame-Options"));
        Assert.Equal("no-referrer", Cabecera(respuesta, "Referrer-Policy"));
        Assert.Equal("default-src 'none'; frame-ancestors 'none'", Cabecera(respuesta, "Content-Security-Policy"));
    }

    [Fact]
    public async Task Demasiados_intentos_de_entrar_desde_la_misma_conexion_devuelven_429()
    {
        var cliente = factory.WithWebHostBuilder(b => b
                .UseSetting("LimitePeticiones:Acceso:Permitidas", "2")
                .UseSetting("LimitePeticiones:Acceso:Minutos", "5"))
            .CreateClient();
        // Cuerpo inválido: el límite cuenta el intento aunque no llegue a validarse
        async Task<HttpResponseMessage> Entrar() =>
            await cliente.PostAsJsonAsync("/api/auth/login", new { correo = "", contrasena = "" });

        Assert.Equal(HttpStatusCode.BadRequest, (await Entrar()).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Entrar()).StatusCode);
        var rechazada = await Entrar();

        Assert.Equal(HttpStatusCode.TooManyRequests, rechazada.StatusCode);
        Assert.True(int.Parse(rechazada.Headers.GetValues("Retry-After").Single()) > 0);
        var problema = await rechazada.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal("Demasiados intentos seguidos", problema?.Title);

        // El límite es por política: refrescar la sesión no gasta intentos de entrar
        var refresco = await cliente.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = "x" });
        Assert.NotEqual(HttpStatusCode.TooManyRequests, refresco.StatusCode);
    }

    private static string? Cabecera(HttpResponseMessage r, string nombre) =>
        r.Headers.TryGetValues(nombre, out var v) || r.Content.Headers.TryGetValues(nombre, out v)
            ? string.Join(",", v)
            : null;
}
