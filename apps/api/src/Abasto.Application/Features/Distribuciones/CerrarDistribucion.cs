using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Distribuciones;

/// <param name="PrecioUnitario">Precio en la farmacia. Solo se usa si el producto es nuevo en ella.</param>
public sealed record LineaRecibida(Guid LineaId, decimal CantidadRecibida, decimal? PrecioUnitario = null);

/// <param name="Lineas">Todas las líneas de la distribución, también las que no llegaron.</param>
public sealed record ConfirmarRecepcionRequest(IReadOnlyList<LineaRecibida> Lineas, string? Observaciones = null);

/// <summary>La farmacia confirma lo que llegó y se suma a su inventario.</summary>
public sealed record ConfirmarRecepcionCommand(Guid Id, ConfirmarRecepcionRequest Datos) : IRequest;

public sealed class ConfirmarRecepcionValidator : AbstractValidator<ConfirmarRecepcionCommand>
{
    public ConfirmarRecepcionValidator()
    {
        RuleFor(x => x.Datos.Observaciones).MaximumLength(500).OverridePropertyName("observaciones");
        RuleFor(x => x.Datos.Lineas).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Indica lo que llegó.")
            .Must(l => l.All(x => x.CantidadRecibida >= 0
                && decimal.Round(x.CantidadRecibida, 2) == x.CantidadRecibida))
            .WithMessage("Las cantidades recibidas no son válidas.")
            .Must(l => l.All(x => x.PrecioUnitario is null or (>= 0 and < 1_000_000_000)
                && decimal.Round(x.PrecioUnitario ?? 0, 2) == (x.PrecioUnitario ?? 0)))
            .WithMessage("Los precios no son válidos.")
            .OverridePropertyName("lineas");
    }
}

public sealed class ConfirmarRecepcionHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<ConfirmarRecepcionCommand>
{
    public async Task Handle(ConfirmarRecepcionCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        if (actual.Rol != RolUsuario.PersonalFarmacia)
            throw new ProhibidoException("Solo la farmacia confirma lo que recibe.");

        var distribucion = await alcance.DistribucionesVisibles().EnCaminoAsync(cmd.Id, ct);
        var recibidas = Emparejar(distribucion, cmd.Datos);

        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        var llegaron = distribucion.Detalles.Where(d => recibidas[d.Id].CantidadRecibida > 0).ToList();
        var productos = llegaron.Select(d => d.ProductoId).ToList();
        var inventarios = await db.Inventarios.De(Unidad.Farmacia(distribucion.FarmaciaId)).ConDetalle()
            .Where(i => productos.Contains(i.ProductoId))
            .ToDictionaryAsync(i => i.ProductoId, ct);

        foreach (var detalle in distribucion.Detalles)
            detalle.CantidadRecibida = recibidas[detalle.Id].CantidadRecibida;

        foreach (var detalle in llegaron)
        {
            if (!inventarios.TryGetValue(detalle.ProductoId, out var inventario))
            {
                var precio = distribucion.Detalles.Where(d => d.ProductoId == detalle.ProductoId)
                    .Select(d => recibidas[d.Id].PrecioUnitario).FirstOrDefault(p => p is not null);
                inventario = new Inventario
                {
                    FarmaciaId = distribucion.FarmaciaId,
                    ProductoId = detalle.ProductoId,
                    Producto = detalle.Producto,
                    PrecioUnitario = precio ?? detalle.PrecioUnitario,
                };
                db.Inventarios.Add(inventario);
                inventarios[detalle.ProductoId] = inventario;
            }
            db.DarEntrada(inventario, detalle, detalle.CantidadRecibida!.Value, null, usuarioId, ahora);
        }
        foreach (var inventario in inventarios.Values)
            inventario.Confirmar(usuarioId, ahora, hoy, umbrales.BajoPct);

        distribucion.Estado = EstadoDistribucion.Confirmada;
        distribucion.ConfirmadaPorId = usuarioId;
        distribucion.FechaEntrega = ahora;
        distribucion.NotaCierre = cmd.Datos.Observaciones.NuloSiVacio();
        db.Auditar("DISTRIBUCION_CONFIRMADA", distribucion.Id, usuarioId);
        await db.GuardarAsync(EscrituraDistribucion.Cambio, ct);
    }

    private static Dictionary<Guid, LineaRecibida> Emparejar(
        Distribucion distribucion, ConfirmarRecepcionRequest datos)
    {
        var lineas = datos.Lineas.DistinctBy(l => l.LineaId).ToDictionary(l => l.LineaId);
        if (datos.Lineas.Count != distribucion.Detalles.Count
            || distribucion.Detalles.Any(d => !lineas.ContainsKey(d.Id)))
            throw GuardadoExtensions.ErrorDeCampo("lineas", "Indica lo recibido de cada línea de la distribución.");

        var excedida = distribucion.Detalles.FirstOrDefault(d => lineas[d.Id].CantidadRecibida > d.CantidadEnviada);
        if (excedida is not null)
            throw GuardadoExtensions.ErrorDeCampo(
                "lineas", $"De {excedida.Producto.Nombre} solo se enviaron {excedida.CantidadEnviada:0.##}.");

        if (distribucion.Detalles.Any(d => lineas[d.Id].CantidadRecibida < d.CantidadEnviada)
            && datos.Observaciones.NuloSiVacio() is null)
            throw GuardadoExtensions.ErrorDeCampo("observaciones", "Explica por qué llegó menos de lo enviado.");
        return lineas;
    }
}

public sealed record CancelarDistribucionRequest(string Motivo);

/// <summary>El almacén anula un envío que sigue en camino y recupera la existencia.</summary>
public sealed record CancelarDistribucionCommand(Guid Id, string Motivo) : IRequest;

public sealed class CancelarDistribucionValidator : AbstractValidator<CancelarDistribucionCommand>
{
    public CancelarDistribucionValidator() =>
        RuleFor(x => x.Motivo).NotEmpty().WithMessage("Explica por qué se cancela.")
            .MaximumLength(250).OverridePropertyName("motivo");
}

public sealed class CancelarDistribucionHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<CancelarDistribucionCommand>
{
    public async Task Handle(CancelarDistribucionCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        if (actual.Rol != RolUsuario.PersonalAlmacen)
            throw new ProhibidoException("Solo el almacén cancela sus distribuciones.");

        var distribucion = await alcance.DistribucionesVisibles().EnCaminoAsync(cmd.Id, ct);
        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        var motivo = cmd.Motivo.Trim();
        var productos = distribucion.Detalles.Select(d => d.ProductoId).ToList();
        var inventarios = await db.Inventarios.De(Unidad.Almacen(distribucion.AlmacenId)).ConDetalle()
            .Where(i => productos.Contains(i.ProductoId))
            .ToDictionaryAsync(i => i.ProductoId, ct);

        foreach (var detalle in distribucion.Detalles)
        {
            var inventario = inventarios[detalle.ProductoId];
            // Vuelve con el monto con que salió: el costo promedio pudo cambiar mientras tanto
            inventario.PromediarPrecio(detalle.CantidadEnviada, detalle.MontoTotal);
            var movimiento = db.DarEntrada(
                inventario, detalle, detalle.CantidadEnviada, $"Cancelada: {motivo}", usuarioId, ahora);
            movimiento.PrecioUnitario = detalle.PrecioUnitario;
            movimiento.MontoTotal = detalle.MontoTotal;
        }
        foreach (var inventario in inventarios.Values)
            inventario.Confirmar(usuarioId, ahora, hoy, umbrales.BajoPct);

        distribucion.Estado = EstadoDistribucion.Cancelada;
        distribucion.NotaCierre = motivo;
        db.Auditar("DISTRIBUCION_CANCELADA", distribucion.Id, usuarioId);
        await db.GuardarAsync(EscrituraDistribucion.Cambio, ct);
    }
}
