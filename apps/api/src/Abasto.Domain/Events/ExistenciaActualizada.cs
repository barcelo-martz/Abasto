using Abasto.Domain.Enums;

namespace Abasto.Domain.Events;

/// <summary>La existencia o los límites de un producto cambiaron en una farmacia, y en qué estado quedó.</summary>
public sealed record ExistenciaActualizada(Guid FarmaciaId, Guid ProductoId, EstadoDisponibilidad Estado);
