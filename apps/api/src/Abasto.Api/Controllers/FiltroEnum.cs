namespace Abasto.Api.Controllers;

internal static class FiltroEnum
{
    /// <summary>Lee un filtro de la query con el mismo formato que el JSON: SALIDA_DISPENSACION. Vacío es «sin filtro».</summary>
    public static bool Leer<T>(string? texto, out T? valor) where T : struct, Enum
    {
        valor = null;
        if (string.IsNullOrWhiteSpace(texto)) return true;
        if (!Enum.TryParse<T>(texto.Replace("_", ""), ignoreCase: true, out var leido) || !Enum.IsDefined(leido))
            return false;
        valor = leido;
        return true;
    }
}
