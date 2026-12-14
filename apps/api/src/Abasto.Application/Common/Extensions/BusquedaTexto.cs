namespace Abasto.Application.Common.Extensions;

/// <summary>Funciones de la base de datos para buscar texto. Solo se usan dentro de consultas.</summary>
public static class BusquedaTexto
{
    /// <summary>Texto en minúsculas y sin tildes.</summary>
    public static string Normalizar(string texto) => throw SoloEnConsultas();

    /// <summary>
    /// Letras que hay que cambiar, añadir o quitar para que el término coincida con alguna palabra del texto
    /// o con su comienzo. Nulo si el texto no tiene palabras.
    /// </summary>
    public static int? Distancia(string termino, string texto) => throw SoloEnConsultas();

    private static InvalidOperationException SoloEnConsultas() =>
        new("Esta función solo se puede usar en una consulta a la base de datos.");
}
