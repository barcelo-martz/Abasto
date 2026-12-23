namespace Abasto.Application.Common.Abstractions;

/// <summary>Un punto en el mapa, en grados.</summary>
public readonly record struct Coordenada(double Latitud, double Longitud);

/// <summary>
/// Distancias y caminos a pie por las calles. Lo implementa un adaptador por cada motor de rutas; si el motor no
/// responde, devuelve null y quien lo usa sigue con la línea recta.
/// </summary>
public interface IServicioRutas
{
    string Proveedor { get; }

    /// <summary>Metros a pie de cada punto a cada otro; null en una celda si no hay camino.</summary>
    Task<double?[][]?> DistanciasAsync(IReadOnlyList<Coordenada> puntos, CancellationToken ct);

    /// <summary>El camino por las calles que pasa por los puntos en ese orden.</summary>
    Task<CaminoCalles?> CaminoAsync(IReadOnlyList<Coordenada> puntos, CancellationToken ct);

    Task<bool> EstaDisponibleAsync(CancellationToken ct);
}

/// <param name="Linea">Los puntos del trazado, para dibujarlo.</param>
/// <param name="Tramos">Uno por cada par de puntos seguidos.</param>
public sealed record CaminoCalles(IReadOnlyList<Coordenada> Linea, IReadOnlyList<TramoCalles> Tramos);

public sealed record TramoCalles(double Metros, double Segundos);
