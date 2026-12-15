using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Domain.Events;

namespace Abasto.Domain.Rules;

/// <summary>Crea la alerta que corresponde al estado en que quedó una existencia.</summary>
public static class FabricaAlertas
{
    /// <summary>Nulo si hay existencia suficiente.</summary>
    public static AlertaTemprana? Crear(ExistenciaActualizada evento) => evento.Estado switch
    {
        EstadoDisponibilidad.Agotado => Nueva(evento, TipoAlerta.Agotado, SeveridadAlerta.Critica),
        EstadoDisponibilidad.BajoStock => Nueva(evento, TipoAlerta.MinimoAlcanzado, SeveridadAlerta.Alta),
        _ => null,
    };

    private static AlertaTemprana Nueva(
        ExistenciaActualizada evento, TipoAlerta tipo, SeveridadAlerta severidad) => new()
        {
            FarmaciaId = evento.FarmaciaId,
            ProductoId = evento.ProductoId,
            Tipo = tipo,
            Severidad = severidad,
            Estado = EstadoAlerta.Abierta,
        };
}
