using System.Text.Json;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Existencias;

/// <param name="CantidadSistema">Lo que mostraba el sistema al contar: si cambió desde entonces, hay que repetirlo.</param>
public sealed record LoteContado(Guid LoteId, decimal CantidadSistema, decimal Cantidad);

/// <param name="Lotes">Todos los lotes con existencia del producto; vacío si se confirma que sigue agotado.</param>
public sealed record RenglonContado(Guid InventarioId, IReadOnlyList<LoteContado> Lotes);

/// <param name="RegistradoEn">Cuándo se contó, si se registró sin conexión y se envía después.</param>
public sealed record ConfirmarConteoRequest(
    Guid IdCliente, string Motivo, IReadOnlyList<RenglonContado> Renglones, DateTimeOffset? RegistradoEn = null);

/// <summary>Conteo físico: ajusta las diferencias y renueva la fecha de todo lo revisado, coincida o no.</summary>
public sealed record ConfirmarConteoCommand(Unidad Unidad, ConfirmarConteoRequest Datos)
    : IRequest<IReadOnlyList<RenglonInventarioDto>>;

public sealed class ConfirmarConteoValidator : AbstractValidator<ConfirmarConteoCommand>
{
    public ConfirmarConteoValidator()
    {
        RuleFor(x => x.Datos.IdCliente).NotEmpty().OverridePropertyName("idCliente");
        RuleFor(x => x.Datos.Motivo).NotEmpty().WithMessage("Indica el motivo del conteo.")
            .MaximumLength(300).OverridePropertyName("motivo");
        RuleFor(x => x.Datos.Renglones).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Revisa al menos un producto.")
            .Must(r => r.Select(x => x.InventarioId).Distinct().Count() == r.Count)
            .WithMessage("Hay productos repetidos en el conteo.")
            .Must(r => r.All(x => x.Lotes is not null && x.Lotes.All(
                l => l.Cantidad is >= 0 and < 1_000_000_000 && decimal.Round(l.Cantidad, 2) == l.Cantidad)))
            .WithMessage("Las cantidades contadas no son válidas.")
            .OverridePropertyName("renglones");
    }
}

public sealed class ConfirmarConteoHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<ConfirmarConteoCommand, IReadOnlyList<RenglonInventarioDto>>
{
    public async Task<IReadOnlyList<RenglonInventarioDto>> Handle(ConfirmarConteoCommand cmd, CancellationToken ct)
    {
        await alcance.AsegurarInventarioAsync(cmd.Unidad, modificar: true, ct);
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");

        var datos = cmd.Datos;
        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var momento = reloj.MomentoDe(datos.RegistradoEn);
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);

        var operacion = await db.OperacionesSync.AsNoTracking()
            .FirstOrDefaultAsync(o => o.IdCliente == datos.IdCliente, ct);
        if (operacion is not null && (operacion.FarmaciaId ?? operacion.AlmacenId) != cmd.Unidad.Id)
            throw new ConflictoException("Ese identificador de operación ya se usó.");

        var ids = datos.Renglones.Select(r => r.InventarioId).ToList();
        var inventarios = await db.Inventarios.De(cmd.Unidad).ConDetalle()
            .Where(i => ids.Contains(i.Id))
            .ToDictionaryAsync(i => i.Id, ct);
        if (inventarios.Count != ids.Count)
            throw new NoEncontradoException("Hay productos que no están en el inventario.");

        if (operacion is null)
        {
            foreach (var renglon in datos.Renglones)
            {
                var inventario = inventarios[renglon.InventarioId];
                AjustarDiferencias(inventario, renglon, datos.Motivo.Trim(), usuarioId, momento);
                inventario.Confirmar(usuarioId, momento, hoy, umbrales.BajoPct);
            }

            db.OperacionesSync.Add(new OperacionSync
            {
                IdCliente = datos.IdCliente,
                UsuarioId = usuarioId,
                FarmaciaId = cmd.Unidad.EsAlmacen ? null : cmd.Unidad.Id,
                AlmacenId = cmd.Unidad.EsAlmacen ? cmd.Unidad.Id : null,
                Tipo = TipoOperacionSync.ActualizarStock,
                Payload = JsonSerializer.Serialize(datos.Renglones),
                CreadaEnCliente = momento,
                Estado = EstadoOperacionSync.Aplicada,
                ProcesadaEn = ahora,
            });
            db.AuditLogs.Add(new AuditLog
            {
                UsuarioId = usuarioId,
                Accion = "INVENTARIO_CONTEO",
                Entidad = cmd.Unidad.EsAlmacen ? nameof(Almacen) : nameof(Farmacia),
                EntidadId = cmd.Unidad.Id,
            });
            await db.GuardarInventarioAsync(ct);
        }

        return ids.Select(id => inventarios[id].ARenglon(ahora, hoy, umbrales)).ToList();
    }

    private void AjustarDiferencias(
        Inventario inventario, RenglonContado renglon, string motivo, Guid usuarioId, DateTime ahora)
    {
        var conExistencia = inventario.Lotes.Where(l => l.Cantidad > 0).ToDictionary(l => l.Id);

        // Si algo entró o salió desde que se empezó a contar, ajustar borraría ese movimiento
        if (renglon.Lotes.Count != conExistencia.Count
            || renglon.Lotes.DistinctBy(l => l.LoteId).Count() != renglon.Lotes.Count
            || renglon.Lotes.Any(l => conExistencia.GetValueOrDefault(l.LoteId)?.Cantidad != l.CantidadSistema))
            throw new ConflictoException(
                $"La existencia de {inventario.Producto.Nombre} cambió durante el conteo. Vuelve a contarlo.");

        foreach (var contado in renglon.Lotes)
        {
            var lote = conExistencia[contado.LoteId];
            var diferencia = contado.Cantidad - lote.Cantidad;
            if (diferencia == 0) continue;

            db.MovimientosInventario.Add(inventario.AplicarMovimiento(
                lote, diferencia > 0 ? TipoMovimiento.AjustePositivo : TipoMovimiento.AjusteNegativo,
                Math.Abs(diferencia), motivo, usuarioId, ahora));
        }
    }
}
