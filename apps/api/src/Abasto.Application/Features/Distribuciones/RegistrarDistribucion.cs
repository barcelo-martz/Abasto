using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using FluentValidation.Results;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Distribuciones;

public sealed record LineaSolicitada(Guid ProductoId, decimal Cantidad);

/// <param name="IdCliente">Identificador que genera el cliente: reenviar la misma distribución no la registra dos veces.</param>
public sealed record RegistrarDistribucionRequest(
    Guid IdCliente, Guid FarmaciaId, IReadOnlyList<LineaSolicitada> Lineas, string? Observaciones = null);

/// <summary>Envía productos a una farmacia. Se descuentan del almacén en el acto y quedan en camino hasta que los reciba.</summary>
public sealed record RegistrarDistribucionCommand(RegistrarDistribucionRequest Datos) : IRequest<Guid>;

public sealed class RegistrarDistribucionValidator : AbstractValidator<RegistrarDistribucionCommand>
{
    public RegistrarDistribucionValidator()
    {
        RuleFor(x => x.Datos.IdCliente).NotEmpty().OverridePropertyName("idCliente");
        RuleFor(x => x.Datos.FarmaciaId).NotEmpty().WithMessage("Elige la farmacia.")
            .OverridePropertyName("farmaciaId");
        RuleFor(x => x.Datos.Observaciones).MaximumLength(500).OverridePropertyName("observaciones");
        RuleFor(x => x.Datos.Lineas).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Añade al menos un producto.")
            .Must(l => l.DistinctBy(x => x.ProductoId).Count() == l.Count)
            .WithMessage("Hay productos repetidos.")
            .Must(l => l.All(x => x.Cantidad is > 0 and < 1_000_000_000
                && decimal.Round(x.Cantidad, 2) == x.Cantidad))
            .WithMessage("Las cantidades deben ser mayores que cero y tener hasta dos decimales.")
            .OverridePropertyName("lineas");
    }
}

public sealed class RegistrarDistribucionHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<RegistrarDistribucionCommand, Guid>
{
    public async Task<Guid> Handle(RegistrarDistribucionCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        if (actual.Rol != RolUsuario.PersonalAlmacen || actual.AlmacenId is not { } almacenId)
            throw new ProhibidoException("Solo el personal del almacén registra distribuciones.");

        var datos = cmd.Datos;
        var previa = await db.Distribuciones.AsNoTracking()
            .Where(d => d.Id == datos.IdCliente).Select(d => new { d.AlmacenId }).SingleOrDefaultAsync(ct);
        if (previa is not null)
            return previa.AlmacenId == almacenId
                ? datos.IdCliente
                : throw new ConflictoException("Ese identificador de operación ya se usó.");

        var farmacia = await db.Farmacias.AsNoTracking()
            .SingleOrDefaultAsync(f => f.Id == datos.FarmaciaId && f.AlmacenId == almacenId, ct)
            ?? throw GuardadoExtensions.ErrorDeCampo("farmaciaId", "Tu almacén no abastece a esa farmacia.");
        if (farmacia.Estado != EstadoUnidad.Activa)
            throw GuardadoExtensions.ErrorDeCampo("farmaciaId", "Esa farmacia está fuera de servicio.");

        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        var productos = datos.Lineas.Select(l => l.ProductoId).ToList();
        var inventarios = await db.Inventarios.De(Unidad.Almacen(almacenId)).ConDetalle()
            .Where(i => productos.Contains(i.ProductoId))
            .ToDictionaryAsync(i => i.ProductoId, ct);
        Comprobar(datos.Lineas, inventarios, hoy);

        var distribucion = new Distribucion
        {
            Id = datos.IdCliente,
            AlmacenId = almacenId,
            FarmaciaId = farmacia.Id,
            Estado = EstadoDistribucion.EnTransito,
            RegistradaPorId = usuarioId,
            Observaciones = datos.Observaciones.NuloSiVacio(),
        };

        foreach (var linea in datos.Lineas)
        {
            var inventario = inventarios[linea.ProductoId];
            var pendiente = linea.Cantidad;

            // Sale primero lo que vence antes
            foreach (var lote in inventario.Lotes
                .Where(l => l.Cantidad > 0 && !l.EstaVencido(hoy))
                .OrderBy(l => l.FechaVencimiento ?? DateOnly.MaxValue).ThenBy(l => l.Codigo))
            {
                if (pendiente == 0) break;
                var cantidad = Math.Min(pendiente, lote.Cantidad);
                pendiente -= cantidad;

                var movimiento = inventario.AplicarMovimiento(
                    lote, TipoMovimiento.SalidaDistribucion, cantidad, null, usuarioId, ahora);
                movimiento.ReferenciaTipo = TipoReferenciaMovimiento.Distribucion;
                movimiento.ReferenciaId = distribucion.Id;
                db.MovimientosInventario.Add(movimiento);

                distribucion.Detalles.Add(new DistribucionDetalle
                {
                    DistribucionId = distribucion.Id,
                    ProductoId = linea.ProductoId,
                    CodigoLote = lote.Codigo,
                    FechaVencimiento = lote.FechaVencimiento,
                    CantidadEnviada = cantidad,
                    PrecioUnitario = Redondear(inventario.PrecioUnitario),
                    MontoTotal = Redondear(cantidad * inventario.PrecioUnitario),
                });
            }
            inventario.Confirmar(usuarioId, ahora, hoy, umbrales.BajoPct);
        }

        distribucion.MontoTotal = distribucion.Detalles.Sum(d => d.MontoTotal);
        db.Distribuciones.Add(distribucion);
        db.Auditar("DISTRIBUCION_REGISTRADA", distribucion.Id, usuarioId);
        await db.GuardarInventarioAsync(ct);
        return distribucion.Id;
    }

    /// <summary>Comprueba todas las líneas antes de descontar nada, para señalar juntas las que fallan.</summary>
    private static void Comprobar(
        IReadOnlyList<LineaSolicitada> lineas, Dictionary<Guid, Inventario> inventarios, DateOnly hoy)
    {
        var errores = new List<ValidationFailure>();
        for (var i = 0; i < lineas.Count; i++)
        {
            var inventario = inventarios.GetValueOrDefault(lineas[i].ProductoId);
            var disponible = inventario is null ? 0 : inventario.Cantidad - inventario.CantidadVencida(hoy);
            if (inventario is null)
                errores.Add(new($"lineas.{i}.productoId", "Ese producto no está en el inventario del almacén."));
            else if (!inventario.Producto.Activo)
                errores.Add(new($"lineas.{i}.productoId", "Ese producto está retirado del catálogo."));
            else if (lineas[i].Cantidad > disponible)
                errores.Add(new($"lineas.{i}.cantidad", $"Solo hay {disponible:0.##} disponibles."));
        }
        if (errores.Count > 0) throw new ValidationException(errores);
    }

    private static decimal Redondear(decimal valor) => Math.Round(valor, 2, MidpointRounding.AwayFromZero);
}
