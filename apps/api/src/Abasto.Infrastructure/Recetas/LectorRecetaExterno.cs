using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Abasto.Application.Common.Abstractions;

namespace Abasto.Infrastructure.Recetas;

/// <summary>
/// Adaptador del servicio de lectura de recetas: un servidor de Tesseract por HTTP
/// (imagen hertzg/tesseract-server, en infra/docker-compose.yml). Convierte su petición y su
/// respuesta en lo que espera <see cref="ILectorReceta"/>. La imagen viaja en memoria y no se guarda.
/// </summary>
public sealed class LectorRecetaExterno(HttpClient http) : ILectorReceta
{
    public const string Nombre = "TESSERACT";

    public string Proveedor => Nombre;

    public async Task<string> LeerTextoAsync(byte[] imagen, string tipoContenido, CancellationToken ct)
    {
        using var formulario = new MultipartFormDataContent();
        formulario.Add(new StringContent("""{"languages":["spa"]}"""), "options");
        var archivo = new ByteArrayContent(imagen);
        archivo.Headers.ContentType = new MediaTypeHeaderValue(tipoContenido);
        formulario.Add(archivo, "file", "receta");

        RespuestaTesseract? respuesta;
        try
        {
            using var envio = await http.PostAsync("tesseract", formulario, ct);
            if (!envio.IsSuccessStatusCode)
            {
                // El servidor responde con error cuando Tesseract no pudo abrir la imagen
                if ((int)envio.StatusCode < 500) return "";
                throw new LectorRecetaNoDisponibleException($"El lector respondió {(int)envio.StatusCode}.");
            }
            respuesta = await envio.Content.ReadFromJsonAsync<RespuestaTesseract>(ct);
        }
        catch (Exception e) when (e is HttpRequestException or System.Text.Json.JsonException
            || e is TaskCanceledException && !ct.IsCancellationRequested)
        {
            throw new LectorRecetaNoDisponibleException("No se pudo contactar con el lector de recetas.", e);
        }

        return respuesta?.Data is { Exit.Code: 0 } datos ? datos.Stdout ?? "" : "";
    }

    /// <summary>Consulta el endpoint de salud del servidor de Tesseract.</summary>
    public async Task<bool> EstaDisponibleAsync(CancellationToken ct)
    {
        try
        {
            using var respuesta = await http.GetAsync(".well-known/health/live", ct);
            return respuesta.IsSuccessStatusCode;
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or OperationCanceledException)
        {
            return false;
        }
    }

    /// <summary>Dirección del servidor, para indicarla en los avisos.</summary>
    public Uri? Direccion => http.BaseAddress;

    private sealed record RespuestaTesseract([property: JsonPropertyName("data")] DatosTesseract? Data);

    private sealed record DatosTesseract(
        [property: JsonPropertyName("stdout")] string? Stdout,
        [property: JsonPropertyName("exit")] SalidaTesseract? Exit);

    private sealed record SalidaTesseract([property: JsonPropertyName("code")] int? Code);
}
