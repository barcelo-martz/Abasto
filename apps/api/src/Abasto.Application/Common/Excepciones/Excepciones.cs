namespace Abasto.Application.Common.Excepciones;

public abstract class AplicacionException : Exception
{
    protected AplicacionException(string mensaje, int estado, string titulo) : base(mensaje)
    {
        Estado = estado;
        Titulo = titulo;
    }

    public int Estado { get; }
    public string Titulo { get; }
}

public sealed class ConflictoException(string mensaje) : AplicacionException(mensaje, 409, "Conflicto");
public sealed class NoAutorizadoException(string mensaje) : AplicacionException(mensaje, 401, "No autorizado");
public sealed class ProhibidoException(string mensaje) : AplicacionException(mensaje, 403, "Acceso denegado");
public sealed class CuentaBloqueadaException(string mensaje) : AplicacionException(mensaje, 423, "Cuenta bloqueada");
public sealed class NoEncontradoException(string mensaje) : AplicacionException(mensaje, 404, "No encontrado");
/// <summary>Los datos son válidos pero no se pueden procesar, como una foto que no se puede leer.</summary>
public sealed class NoProcesableException(string mensaje) : AplicacionException(mensaje, 422, "No se pudo procesar");
/// <summary>Un servicio del que depende la operación no responde.</summary>
public sealed class ServicioNoDisponibleException(string mensaje) : AplicacionException(mensaje, 503, "Servicio no disponible");
