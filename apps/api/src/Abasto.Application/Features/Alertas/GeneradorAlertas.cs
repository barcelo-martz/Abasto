using Abasto.Application.Common.Abstractions;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Domain.Events;
using Abasto.Domain.Rules;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Alertas;

/// <summary>
/// Escucha los cambios de existencia y deja las alertas de ruptura al día: abre la que falta y resuelve la que ya
/// no corresponde. No guarda: sus cambios van en el mismo guardado que la existencia.
/// </summary>
public static class GeneradorAlertas
{
    /// <summary>Las que siguen vigentes, vistas o no, de los tipos que genera la existencia.</summary>
    public static IQueryable<AlertaTemprana> DeRuptura(this IQueryable<AlertaTemprana> alertas) => alertas.Where(a =>
        (a.Tipo == TipoAlerta.Agotado || a.Tipo == TipoAlerta.MinimoAlcanzado)
        && (a.Estado == EstadoAlerta.Abierta || a.Estado == EstadoAlerta.Reconocida));

    public static async Task AtenderAsync(
        IAbastoDbContext db, IReadOnlyCollection<ExistenciaActualizada> eventos, DateTime ahora, CancellationToken ct)
    {
        if (eventos.Count == 0) return;

        var farmacias = eventos.Select(e => e.FarmaciaId).Distinct().ToList();
        var productos = eventos.Select(e => e.ProductoId).Distinct().ToList();
        var vigentes = (await db.AlertasTempranas.DeRuptura()
                .Where(a => farmacias.Contains(a.FarmaciaId) && productos.Contains(a.ProductoId))
                .ToListAsync(ct))
            .ToLookup(a => (a.FarmaciaId, a.ProductoId));
        // Lo retirado del catálogo no se repone: que se agote es lo esperado
        var retirados = (await db.Productos.Where(p => productos.Contains(p.Id) && !p.Activo)
            .Select(p => p.Id).ToListAsync(ct)).ToHashSet();

        foreach (var evento in eventos)
        {
            var nueva = retirados.Contains(evento.ProductoId) ? null : FabricaAlertas.Crear(evento);
            var suyas = vigentes[(evento.FarmaciaId, evento.ProductoId)].ToList();

            foreach (var superada in suyas.Where(a => a.Tipo != nueva?.Tipo)) superada.Resolver(ahora);
            if (nueva is not null && suyas.All(a => a.Tipo != nueva.Tipo)) db.AlertasTempranas.Add(nueva);
        }
    }
}
