using System.Linq.Expressions;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Traslados;

internal static class EscrituraTraslado
{
    public const string Cambio =
        "El traslado o el inventario cambió mientras guardabas. Actualiza e inténtalo de nuevo.";

    /// <summary>El traslado con su línea, si quien lo pide puede actuar sobre él.</summary>
    public static async Task<Traslado> TrasladoAsync(
        this IAbastoDbContext db, Guid id, Expression<Func<Traslado, bool>> permitido, CancellationToken ct) =>
        await db.Traslados.Include(t => t.Detalles).Where(permitido).SingleOrDefaultAsync(t => t.Id == id, ct)
        ?? throw new NoEncontradoException("El traslado solicitado no existe.");

    public static void Exigir(this Traslado traslado, EstadoTraslado estado)
    {
        if (traslado.Estado == estado) return;
        throw new ConflictoException(traslado.Estado switch
        {
            EstadoTraslado.Solicitado => "Ese traslado todavía espera la respuesta del supervisor.",
            EstadoTraslado.EnTransito => "Ese traslado ya se aprobó y está en camino.",
            EstadoTraslado.Rechazado => "Ese traslado se rechazó.",
            EstadoTraslado.Cancelado => "Ese traslado se canceló.",
            EstadoTraslado.Recibido => "Ese traslado ya se recibió.",
            _ => "Ese traslado no admite ese cambio.",
        });
    }

    public static Guid AsegurarSupervisor(this ICurrentUser actual) =>
        actual.Rol == RolUsuario.SupervisorMunicipal && actual.MunicipioId is not null && actual.Id is { } id
            ? id
            : throw new ProhibidoException("Solo el supervisor del municipio resuelve los traslados.");

    public static IRuleBuilderOptions<T, decimal> CantidadValida<T>(this IRuleBuilder<T, decimal> regla) =>
        regla.GreaterThan(0).WithMessage("La cantidad debe ser mayor que cero.")
            .PrecisionScale(14, 2, true).WithMessage("La cantidad admite hasta dos decimales.");

    /// <summary>Lo que se puede entregar de un producto en una farmacia, sin los lotes vencidos.</summary>
    public static Task<decimal> DisponibleAsync(
        this IAbastoDbContext db, Guid farmaciaId, Guid productoId, DateOnly hoy, CancellationToken ct) =>
        db.Inventarios.Where(i => i.FarmaciaId == farmaciaId && i.ProductoId == productoId)
            .Select(i => i.Cantidad - i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad))
            .FirstOrDefaultAsync(ct);

    public static void AuditarTraslado(this IAbastoDbContext db, string accion, Guid trasladoId, Guid usuarioId) =>
        db.AuditLogs.Add(new AuditLog
        {
            UsuarioId = usuarioId,
            Accion = accion,
            Entidad = nameof(Traslado),
            EntidadId = trasladoId,
        });
}
