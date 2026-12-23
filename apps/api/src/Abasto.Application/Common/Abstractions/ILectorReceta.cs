namespace Abasto.Application.Common.Abstractions;

/// <summary>
/// Lo que la aplicación espera de un servicio de lectura de recetas: el texto de una imagen.
/// Cada proveedor se adapta a esta interfaz, así cambiarlo no afecta al resto del sistema.
/// </summary>
public interface ILectorReceta
{
    /// <summary>Nombre del proveedor, para avisar cuando la lectura es de demostración.</summary>
    string Proveedor { get; }

    /// <summary>
    /// Texto que se lee en la imagen; vacío si no se distingue nada. La imagen no se guarda.
    /// Lanza <see cref="LectorRecetaNoDisponibleException"/> si el servicio no responde.
    /// </summary>
    Task<string> LeerTextoAsync(byte[] imagen, string tipoContenido, CancellationToken ct);

    /// <summary>Si el servicio responde ahora. No lanza excepciones: ante cualquier fallo devuelve false.</summary>
    Task<bool> EstaDisponibleAsync(CancellationToken ct);
}

public sealed class LectorRecetaNoDisponibleException(string mensaje, Exception? causa = null)
    : Exception(mensaje, causa);
