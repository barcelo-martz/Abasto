using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Catalogo;

/// <summary>Un producto que puede sustituir a otro y que hay en alguna farmacia.</summary>
/// <param name="PrincipiosActivos">Los mismos que el producto consultado, salvo en las validadas a mano.</param>
/// <param name="FarmaciasConExistencia">Farmacias en servicio que lo tienen, dentro del ámbito consultado.</param>
/// <param name="Validada">Si un profesional la registró a mano; si no, coincide por principio activo.</param>
/// <param name="Motivo">Por qué se validó, en las registradas a mano.</param>
public sealed record AlternativaProductoDto(
    Guid Id,
    string Codigo,
    string Nombre,
    string? Concentracion,
    string? Presentacion,
    FormaFarmaceutica? FormaFarmaceutica,
    IReadOnlyList<string> PrincipiosActivos,
    int FarmaciasConExistencia,
    bool Validada,
    string? Motivo);

/// <param name="Agotado">Si el producto consultado no está en ninguna farmacia en servicio del ámbito.</param>
/// <param name="FarmaciasConExistencia">Farmacias del ámbito que tienen el producto consultado.</param>
public sealed record AlternativasDto(
    bool Agotado, int FarmaciasConExistencia, IReadOnlyList<AlternativaProductoDto> Items);

/// <summary>
/// Alternativas de un producto que se pueden conseguir: las que tienen exactamente los mismos principios activos y
/// las validadas a mano. Sin municipio, cuenta todas las farmacias.
/// </summary>
public sealed record BuscarAlternativasQuery(Guid ProductoId, Guid? MunicipioId) : IRequest<AlternativasDto>;

public sealed class BuscarAlternativasHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<BuscarAlternativasQuery, AlternativasDto>
{
    public async Task<AlternativasDto> Handle(BuscarAlternativasQuery q, CancellationToken ct)
    {
        if (!await db.Productos.AnyAsync(p => p.Id == q.ProductoId && p.Activo, ct))
            throw new NoEncontradoException("El producto solicitado no existe.");

        var hoy = reloj.HoyEnCuba();
        var propio = await CalculoAlternativas.FarmaciasConExistencia(db, [q.ProductoId], q.MunicipioId, hoy, ct);
        var cuantas = propio.GetValueOrDefault(q.ProductoId);
        var items = await CalculoAlternativas.Disponibles(db, q.ProductoId, q.MunicipioId, hoy, ct);
        return new AlternativasDto(cuantas == 0, cuantas, items);
    }
}

internal static class CalculoAlternativas
{
    /// <summary>
    /// Las que hay en alguna farmacia del ámbito: primero las validadas, luego las que están en más farmacias.
    /// Un producto sin principio activo, como un insumo, solo tiene las validadas.
    /// </summary>
    public static async Task<List<AlternativaProductoDto>> Disponibles(
        IAbastoDbContext db, Guid productoId, Guid? municipioId, DateOnly hoy, CancellationToken ct)
    {
        var principios = await db.ProductosPrincipiosActivos.AsNoTracking()
            .Where(pa => pa.ProductoId == productoId).Select(pa => pa.PrincipioActivoId).ToListAsync(ct);
        var validadas = await db.AlternativasProducto.AsNoTracking()
            .Where(a => a.ProductoId == productoId && a.EstadoValidacion == EstadoValidacionAlternativa.Validada)
            .ToDictionaryAsync(a => a.AlternativaId, a => a.Motivo, ct);

        // Mismo conjunto de principios activos: ni uno más ni uno menos
        var mismos = principios.Count == 0
            ? []
            : await db.Productos.AsNoTracking()
                .Where(p => p.Id != productoId
                    && p.PrincipiosActivos.Count == principios.Count
                    && p.PrincipiosActivos.All(pa => principios.Contains(pa.PrincipioActivoId)))
                .Select(p => p.Id)
                .ToListAsync(ct);
        var candidatos = mismos.Union(validadas.Keys).ToList();
        if (candidatos.Count == 0) return [];

        var existencia = await FarmaciasConExistencia(db, candidatos, municipioId, hoy, ct);
        var productos = await db.Productos.AsNoTracking()
            .Where(p => candidatos.Contains(p.Id) && p.Activo)
            .Select(p => new
            {
                p.Id,
                p.Codigo,
                p.Nombre,
                p.Concentracion,
                p.Presentacion,
                p.FormaFarmaceutica,
                Principios = p.PrincipiosActivos.OrderBy(pa => pa.PrincipioActivo.Nombre)
                    .Select(pa => pa.PrincipioActivo.Nombre).ToList(),
            })
            .ToListAsync(ct);

        return productos
            .Where(p => existencia.GetValueOrDefault(p.Id) > 0)
            .Select(p => new AlternativaProductoDto(
                p.Id, p.Codigo, p.Nombre, p.Concentracion, p.Presentacion, p.FormaFarmaceutica, p.Principios,
                existencia[p.Id], validadas.ContainsKey(p.Id), validadas.GetValueOrDefault(p.Id)))
            .OrderByDescending(a => a.Validada)
            .ThenByDescending(a => a.FarmaciasConExistencia)
            .ThenBy(a => a.Nombre)
            .ToList();
    }

    /// <summary>Por producto, cuántas farmacias en servicio tienen algo que se pueda entregar, sin lo vencido.</summary>
    public static async Task<Dictionary<Guid, int>> FarmaciasConExistencia(
        IAbastoDbContext db, IReadOnlyCollection<Guid> productos, Guid? municipioId, DateOnly hoy,
        CancellationToken ct)
    {
        var farmacias = db.Farmacias.Where(f => f.Estado == EstadoUnidad.Activa);
        if (municipioId is { } id) farmacias = farmacias.Where(f => f.MunicipioId == id);

        return await db.Inventarios.AsNoTracking()
            .Where(i => productos.Contains(i.ProductoId) && farmacias.Any(f => f.Id == i.FarmaciaId)
                && i.Cantidad > i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad))
            .GroupBy(i => i.ProductoId)
            .Select(g => new { g.Key, Cuantas = g.Count() })
            .ToDictionaryAsync(g => g.Key, g => g.Cuantas, ct);
    }
}
