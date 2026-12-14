using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Domain.Entities;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Existencias;

internal static class EscrituraInventario
{
    private static readonly TimeSpan AntiguedadMaxima = TimeSpan.FromDays(30);

    public static Task GuardarInventarioAsync(this IAbastoDbContext db, CancellationToken ct) =>
        db.GuardarAsync("El inventario cambió mientras guardabas. Actualiza e inténtalo de nuevo.", ct);

    public static IQueryable<Inventario> De(this IQueryable<Inventario> inventarios, Unidad unidad) =>
        unidad.EsAlmacen
            ? inventarios.Where(i => i.AlmacenId == unidad.Id)
            : inventarios.Where(i => i.FarmaciaId == unidad.Id);

    public static IQueryable<Inventario> ConDetalle(this IQueryable<Inventario> inventarios) => inventarios
        .Include(i => i.Producto).ThenInclude(p => p.Categoria)
        .Include(i => i.Lotes);

    /// <summary>
    /// Momento de un cambio. Lo registrado sin conexión conserva la hora en que se hizo, no la del envío;
    /// si el reloj del dispositivo no es creíble, vale la del servidor.
    /// </summary>
    public static DateTime MomentoDe(this TimeProvider reloj, DateTimeOffset? registradoEn)
    {
        var ahora = reloj.GetUtcNow();
        return (registradoEn is { } momento && momento <= ahora && momento >= ahora - AntiguedadMaxima
            ? momento
            : ahora).UtcDateTime;
    }

    public static ValidationException Invalido(string campo, string mensaje) =>
        GuardadoExtensions.ErrorDeCampo(campo, mensaje);
}
