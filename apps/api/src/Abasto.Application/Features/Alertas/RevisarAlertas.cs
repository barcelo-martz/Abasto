using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Events;
using Abasto.Domain.Rules;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Alertas;

/// <summary>
/// Repasa la existencia de todas las farmacias. Cubre lo que cambia sin que nadie registre nada, como un lote que
/// vence, un producto que se retira del catálogo o un umbral nuevo.
/// </summary>
public sealed record RevisarAlertasCommand : IRequest;

public sealed class RevisarAlertasHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<RevisarAlertasCommand>
{
    public Task Handle(RevisarAlertasCommand cmd, CancellationToken ct) => RevisarTodas(db, reloj, ct);

    /// <summary>Guarda farmacia por farmacia, para no tener todo el municipio en memoria.</summary>
    public static async Task RevisarTodas(IAbastoDbContext db, TimeProvider reloj, CancellationToken ct)
    {
        var hoy = reloj.HoyEnCuba();
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        var farmacias = await db.Farmacias.Select(f => f.Id).ToListAsync(ct);

        foreach (var farmaciaId in farmacias)
        {
            var existencias = await db.Inventarios.AsNoTracking()
                .Where(i => i.FarmaciaId == farmaciaId)
                .Select(i => new
                {
                    i.ProductoId,
                    Disponible = i.Cantidad
                        - i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad),
                    i.Minimo,
                    i.Maximo,
                })
                .ToListAsync(ct);
            var eventos = existencias.Select(i => new ExistenciaActualizada(
                farmaciaId, i.ProductoId,
                ReglasInventario.CalcularDisponibilidad(i.Disponible, i.Minimo, i.Maximo, umbrales.BajoPct)))
                .ToList();

            await GeneradorAlertas.AtenderAsync(db, eventos, reloj.GetUtcNow().UtcDateTime, ct);
            await db.SaveChangesAsync(ct);
        }
    }
}
