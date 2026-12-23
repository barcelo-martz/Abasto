using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Abasto.Application.Common.Abstractions;
using Microsoft.Extensions.Logging;

namespace Abasto.Infrastructure.Rutas;

/// <summary>
/// Adaptador del motor de rutas OSRM (servicio «rutas» de infra/docker-compose.yml), preparado con el mapa de
/// calles de Cuba de OpenStreetMap y el perfil a pie. Las ubicaciones no salen del servidor de Abasto.
/// </summary>
public sealed class ServicioRutasOsrm(HttpClient http, ILogger<ServicioRutasOsrm> log) : IServicioRutas
{
    public const string Nombre = "OSRM";

    public string Proveedor => Nombre;

    /// <summary>Dirección del motor, para indicarla en los avisos.</summary>
    public Uri? Direccion => http.BaseAddress;

    public async Task<double?[][]?> DistanciasAsync(IReadOnlyList<Coordenada> puntos, CancellationToken ct)
    {
        if (puntos.Count < 2) return null;
        var respuesta = await PedirAsync<RespuestaTabla>($"table/v1/foot/{Coordenadas(puntos)}?annotations=distance", ct);
        return respuesta is { Code: "Ok", Distances: { } d } && d.Length == puntos.Count ? d : null;
    }

    public async Task<CaminoCalles?> CaminoAsync(IReadOnlyList<Coordenada> puntos, CancellationToken ct)
    {
        if (puntos.Count < 2) return null;
        var respuesta = await PedirAsync<RespuestaRuta>(
            $"route/v1/foot/{Coordenadas(puntos)}?overview=full&geometries=geojson&steps=false", ct);
        if (respuesta is not { Code: "Ok", Routes: [var ruta, ..] }
            || ruta.Geometry?.Coordinates is not { } linea || ruta.Legs?.Length != puntos.Count - 1)
            return null;
        return new CaminoCalles(
            linea.Where(c => c.Length >= 2).Select(c => new Coordenada(c[1], c[0])).ToList(),
            ruta.Legs.Select(t => new TramoCalles(t.Distance, t.Duration)).ToList());
    }

    public async Task<bool> EstaDisponibleAsync(CancellationToken ct)
    {
        // Una ruta corta en La Habana: si el mapa no está cargado, falla
        var prueba = await PedirAsync<RespuestaRuta>(
            "route/v1/foot/-82.3666,23.1136;-82.3600,23.1180?overview=false", ct);
        return prueba is { Code: "Ok" };
    }

    private async Task<T?> PedirAsync<T>(string ruta, CancellationToken ct) where T : class
    {
        try
        {
            using var respuesta = await http.GetAsync(ruta, ct);
            // OSRM responde 400 con un código (NoRoute, NoSegment…) cuando un punto queda lejos de las calles
            if (!respuesta.IsSuccessStatusCode && (int)respuesta.StatusCode != 400) return null;
            return await respuesta.Content.ReadFromJsonAsync<T>(ct);
        }
        catch (Exception e) when (e is HttpRequestException or System.Text.Json.JsonException
            || e is TaskCanceledException && !ct.IsCancellationRequested)
        {
            log.LogWarning("El motor de rutas no respondió ({Error}); el recorrido sale en línea recta.", e.Message);
            return null;
        }
    }

    private static string Coordenadas(IEnumerable<Coordenada> puntos) =>
        string.Join(';', puntos.Select(p => string.Create(CultureInfo.InvariantCulture, $"{p.Longitud:0.######},{p.Latitud:0.######}")));

    private sealed record RespuestaTabla(
        [property: JsonPropertyName("code")] string? Code,
        [property: JsonPropertyName("distances")] double?[][]? Distances);

    private sealed record RespuestaRuta(
        [property: JsonPropertyName("code")] string? Code,
        [property: JsonPropertyName("routes")] RutaOsrm[]? Routes);

    private sealed record RutaOsrm(
        [property: JsonPropertyName("geometry")] GeometriaOsrm? Geometry,
        [property: JsonPropertyName("legs")] TramoOsrm[]? Legs);

    private sealed record GeometriaOsrm([property: JsonPropertyName("coordinates")] double[][]? Coordinates);

    private sealed record TramoOsrm(
        [property: JsonPropertyName("distance")] double Distance,
        [property: JsonPropertyName("duration")] double Duration);
}

/// <summary>Sin motor de rutas: el recorrido se calcula y se dibuja en línea recta.</summary>
public sealed class ServicioRutasLineaRecta : IServicioRutas
{
    public const string Nombre = "LINEA_RECTA";

    public string Proveedor => Nombre;

    public Task<double?[][]?> DistanciasAsync(IReadOnlyList<Coordenada> puntos, CancellationToken ct) =>
        Task.FromResult<double?[][]?>(null);

    public Task<CaminoCalles?> CaminoAsync(IReadOnlyList<Coordenada> puntos, CancellationToken ct) =>
        Task.FromResult<CaminoCalles?>(null);

    public Task<bool> EstaDisponibleAsync(CancellationToken ct) => Task.FromResult(true);
}
