namespace Abasto.Api.Middleware;

/// <summary>
/// Cabeceras que cierran ataques comunes del navegador (OWASP A05): la API solo devuelve JSON, así que nada de lo que
/// responde debe interpretarse como otro tipo, cargar recursos ni mostrarse dentro de otra página.
/// </summary>
public static class CabecerasSeguridad
{
    // Swagger UI es una página con scripts y estilos: con esta política no se vería (solo existe en desarrollo)
    private const string RutaSwagger = "/swagger";

    public static IApplicationBuilder UseCabecerasSeguridad(this IApplicationBuilder app) =>
        app.Use((contexto, siguiente) =>
        {
            // Al empezar a responder y no antes: el manejador de errores vacía las cabeceras al reescribir la respuesta
            contexto.Response.OnStarting(() =>
            {
                var cabeceras = contexto.Response.Headers;
                cabeceras.XContentTypeOptions = "nosniff";
                cabeceras.XFrameOptions = "DENY";
                cabeceras["Referrer-Policy"] = "no-referrer";
                cabeceras["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
                if (!contexto.Request.Path.StartsWithSegments(RutaSwagger))
                    cabeceras.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
                return Task.CompletedTask;
            });
            return siguiente(contexto);
        });
}
