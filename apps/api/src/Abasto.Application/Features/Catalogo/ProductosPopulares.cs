using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Extensions;
using Abasto.Domain.Entities;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Catalogo;

/// <summary>
/// Los medicamentos que más se consultan en el portal en los últimos 30 días. Si aún hay pocas consultas, se completa
/// con los que están en más farmacias, para que la página de búsqueda nunca empiece vacía.
/// </summary>
public sealed record ProductosPopularesQuery(int Limite = 8) : IRequest<IReadOnlyList<ProductoResumenDto>>;

public sealed class ProductosPopularesValidator : AbstractValidator<ProductosPopularesQuery>
{
    public ProductosPopularesValidator() => RuleFor(q => q.Limite).InclusiveBetween(1, 24);
}

public sealed class ProductosPopularesHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<ProductosPopularesQuery, IReadOnlyList<ProductoResumenDto>>
{
    private static readonly TimeSpan Ventana = TimeSpan.FromDays(30);

    public async Task<IReadOnlyList<ProductoResumenDto>> Handle(ProductosPopularesQuery q, CancellationToken ct)
    {
        var desde = reloj.GetUtcNow().UtcDateTime - Ventana;
        var hoy = reloj.HoyEnCuba();
        var activos = db.Productos.AsNoTracking().Where(p => p.Activo);

        var masBuscados = await db.BusquedasRegistro.AsNoTracking()
            .Where(b => b.ProductoId != null && b.CreadoEn >= desde && activos.Any(p => p.Id == b.ProductoId))
            .GroupBy(b => b.ProductoId!.Value)
            .OrderByDescending(g => g.Count()).ThenBy(g => g.Key)
            .Select(g => g.Key)
            .Take(q.Limite)
            .ToListAsync(ct);

        var ids = masBuscados;
        if (ids.Count < q.Limite)
        {
            var masPresentes = await activos
                .Where(p => !masBuscados.Contains(p.Id))
                .OrderByDescending(p => db.Inventarios.Count(i => i.ProductoId == p.Id && i.FarmaciaId != null
                    && i.Cantidad > i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad)))
                .ThenBy(p => p.Nombre)
                .Select(p => p.Id)
                .Take(q.Limite - ids.Count)
                .ToListAsync(ct);
            ids = [.. masBuscados, .. masPresentes];
        }

        var resumenes = (await activos.Where(p => ids.Contains(p.Id))
                .Select(p => new ProductoResumenDto(
                    p.Id, p.Codigo, p.Nombre, p.NombreComercial, p.Tipo, p.Categoria.Nombre, p.FormaFarmaceutica,
                    p.ViaAdministracion, p.Concentracion, p.Presentacion, p.UnidadInventario, p.RequiereReceta,
                    p.PrincipiosActivos.OrderBy(pa => pa.PrincipioActivo.Nombre)
                        .Select(pa => pa.PrincipioActivo.Nombre).ToList(),
                    db.Inventarios.Count(i => i.ProductoId == p.Id && i.FarmaciaId != null
                        && i.Cantidad > i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad))))
                .ToListAsync(ct))
            .ToDictionary(p => p.Id);
        return ids.Where(resumenes.ContainsKey).Select(id => resumenes[id]).ToList();
    }
}

internal static class RegistroBusquedas
{
    /// <summary>
    /// Anota que alguien consultó dónde hay un producto. Es anónimo: no guarda quién ni desde dónde, solo el municipio
    /// elegido, para saber qué se busca y qué falta.
    /// </summary>
    public static void Registrar(
        this IAbastoDbContext db, Guid productoId, string nombre, Guid? municipioId, int resultados, bool sinDisponibilidad) =>
        db.BusquedasRegistro.Add(new BusquedaRegistro
        {
            ProductoId = productoId,
            TextoConsulta = nombre.Length > 200 ? nombre[..200] : nombre,
            MunicipioId = municipioId,
            Resultados = resultados,
            SinDisponibilidad = sinDisponibilidad,
        });
}
