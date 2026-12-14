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

/// <param name="IdCliente">Identificador que genera el cliente: reenviar la misma operación no la aplica dos veces.</param>
/// <param name="LoteId">Lote del que se descuenta o que se ajusta. Las entradas usan <paramref name="CodigoLote"/>.</param>
/// <param name="PrecioUnitario">Farmacias: obligatorio al añadir un producto; en otra entrada actualiza el precio.</param>
/// <param name="MontoTotal">Almacenes: lo que costó la entrada completa.</param>
/// <param name="RegistradoEn">Cuándo se hizo, si se registró sin conexión y se envía después.</param>
public sealed record RegistrarMovimientoRequest(
    Guid IdCliente, Guid ProductoId, TipoMovimiento Tipo, decimal Cantidad, Guid? LoteId = null,
    string? CodigoLote = null, DateOnly? FechaVencimiento = null, decimal? PrecioUnitario = null,
    string? Motivo = null, string? Ubicacion = null, decimal? MontoTotal = null,
    DateTimeOffset? RegistradoEn = null);

public sealed record RegistrarMovimientoCommand(Unidad Unidad, RegistrarMovimientoRequest Datos)
    : IRequest<RenglonInventarioDto>;

public sealed class RegistrarMovimientoValidator : AbstractValidator<RegistrarMovimientoCommand>
{
    // Los traslados y las distribuciones del almacén tienen su propio flujo
    private static readonly TipoMovimiento[] Manuales =
    [
        TipoMovimiento.CargaInicial, TipoMovimiento.EntradaDistribucion, TipoMovimiento.SalidaDispensacion,
        TipoMovimiento.AjustePositivo, TipoMovimiento.AjusteNegativo, TipoMovimiento.Baja,
    ];

    public RegistrarMovimientoValidator()
    {
        RuleFor(x => x.Datos.IdCliente).NotEmpty().OverridePropertyName("idCliente");
        RuleFor(x => x.Datos.ProductoId).NotEmpty().WithMessage("Elige un producto.")
            .OverridePropertyName("productoId");
        RuleFor(x => x.Datos.Tipo).Must(t => Manuales.Contains(t))
            .WithMessage("Ese movimiento no se registra a mano.").OverridePropertyName("tipo");
        RuleFor(x => x.Datos.Tipo).NotEqual(TipoMovimiento.SalidaDispensacion)
            .WithMessage("Un almacén no dispensa: registra una distribución.")
            .OverridePropertyName("tipo").When(x => x.Unidad.EsAlmacen);
        RuleFor(x => x.Datos.Cantidad)
            .GreaterThan(0).WithMessage("La cantidad debe ser mayor que cero.")
            .PrecisionScale(14, 2, true).WithMessage("La cantidad admite hasta dos decimales.")
            .OverridePropertyName("cantidad");
        RuleFor(x => x.Datos.CodigoLote).MaximumLength(50).OverridePropertyName("codigoLote");
        RuleFor(x => x.Datos.Motivo).MaximumLength(300).OverridePropertyName("motivo");
        RuleFor(x => x.Datos.Ubicacion).MaximumLength(120).OverridePropertyName("ubicacion");
        RuleFor(x => x.Datos.PrecioUnitario)
            .GreaterThanOrEqualTo(0).WithMessage("Escribe un precio válido.")
            .PrecisionScale(14, 2, true).WithMessage("El precio admite hasta dos decimales.")
            .OverridePropertyName("precioUnitario");

        RuleFor(x => x.Datos.MontoTotal)
            .NotNull().WithMessage("Escribe el monto total de la entrada.")
            .GreaterThanOrEqualTo(0).WithMessage("Escribe un monto válido.")
            .PrecisionScale(14, 2, true).WithMessage("El monto admite hasta dos decimales.")
            .OverridePropertyName("montoTotal")
            .When(x => x.Unidad.EsAlmacen && EsEntradaDeMercancia(x.Datos.Tipo));

        RuleFor(x => x.Datos.CodigoLote).NotEmpty().WithMessage("Escribe el número de lote.")
            .OverridePropertyName("codigoLote").When(x => EsEntradaDeMercancia(x.Datos.Tipo));
        RuleFor(x => x.Datos.LoteId).NotEmpty().WithMessage("Elige el lote.")
            .OverridePropertyName("loteId").When(x => !EsEntradaDeMercancia(x.Datos.Tipo));
        RuleFor(x => x.Datos.Motivo).NotEmpty().WithMessage("Explica el motivo del ajuste o la baja.")
            .OverridePropertyName("motivo").When(x => ExigeMotivo(x.Datos.Tipo));
    }

    internal static bool EsEntradaDeMercancia(TipoMovimiento tipo) =>
        tipo is TipoMovimiento.CargaInicial or TipoMovimiento.EntradaDistribucion;

    internal static bool ExigeMotivo(TipoMovimiento tipo) =>
        tipo is TipoMovimiento.AjustePositivo or TipoMovimiento.AjusteNegativo or TipoMovimiento.Baja;
}

public sealed class RegistrarMovimientoHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<RegistrarMovimientoCommand, RenglonInventarioDto>
{
    public async Task<RenglonInventarioDto> Handle(RegistrarMovimientoCommand cmd, CancellationToken ct)
    {
        await alcance.AsegurarInventarioAsync(cmd.Unidad, modificar: true, ct);
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");

        var datos = cmd.Datos;
        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var momento = reloj.MomentoDe(datos.RegistradoEn);
        var dia = momento.AFechaCuba();
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);

        var yaAplicado = await db.MovimientosInventario.AsNoTracking()
            .Where(m => m.IdCliente == datos.IdCliente)
            .Select(m => new { m.InventarioId, UnidadId = m.Inventario.FarmaciaId ?? m.Inventario.AlmacenId })
            .FirstOrDefaultAsync(ct);
        if (yaAplicado is not null)
        {
            if (yaAplicado.UnidadId != cmd.Unidad.Id)
                throw new ConflictoException("Ese identificador de operación ya se usó.");
            var previo = await db.Inventarios.AsNoTracking().ConDetalle()
                .SingleAsync(i => i.Id == yaAplicado.InventarioId, ct);
            return previo.ARenglon(ahora, hoy, umbrales);
        }

        var inventario = await db.Inventarios.De(cmd.Unidad).ConDetalle()
            .SingleOrDefaultAsync(i => i.ProductoId == datos.ProductoId, ct);

        var esEntrada = RegistrarMovimientoValidator.EsEntradaDeMercancia(datos.Tipo);
        if (inventario is null)
        {
            if (!esEntrada) throw new NoEncontradoException("Ese producto no está en el inventario.");
            inventario = await CrearInventario(cmd.Unidad, datos, ct);
        }
        else if (datos.Tipo == TipoMovimiento.CargaInicial)
        {
            throw new ConflictoException("Ese producto ya está en el inventario. Registra una entrada.");
        }

        var monto = esEntrada && cmd.Unidad.EsAlmacen ? datos.MontoTotal : null;
        if (monto is not null) inventario.PromediarPrecio(datos.Cantidad, monto.Value);
        else if (esEntrada && datos.PrecioUnitario is { } precio) inventario.PrecioUnitario = precio;
        if (esEntrada && Normalizar(datos.Ubicacion) is { } ubicacion) inventario.Ubicacion = ubicacion;

        var lote = esEntrada ? LoteDeEntrada(inventario, datos, dia) : LoteExistente(inventario, datos, dia);

        var movimiento = inventario.AplicarMovimiento(
            lote, datos.Tipo, datos.Cantidad, Normalizar(datos.Motivo), usuarioId, momento, datos.IdCliente);
        if (monto is not null)
        {
            // En el historial queda lo que costó esta entrada, no el promedio
            movimiento.PrecioUnitario = monto.Value / datos.Cantidad;
            movimiento.MontoTotal = monto.Value;
        }
        db.MovimientosInventario.Add(movimiento);
        inventario.Confirmar(usuarioId, momento, hoy, umbrales.BajoPct);

        if (RegistrarMovimientoValidator.ExigeMotivo(datos.Tipo))
            db.AuditLogs.Add(new AuditLog
            {
                UsuarioId = usuarioId,
                Accion = datos.Tipo == TipoMovimiento.Baja ? "INVENTARIO_BAJA" : "INVENTARIO_AJUSTE",
                Entidad = nameof(Inventario),
                EntidadId = inventario.Id,
            });

        await db.GuardarInventarioAsync(ct);
        return inventario.ARenglon(ahora, hoy, umbrales);
    }

    private async Task<Inventario> CrearInventario(
        Unidad unidad, RegistrarMovimientoRequest datos, CancellationToken ct)
    {
        var producto = await db.Productos.Include(p => p.Categoria)
            .SingleOrDefaultAsync(p => p.Id == datos.ProductoId && p.Activo, ct)
            ?? throw new NoEncontradoException("El producto solicitado no existe.");
        if (!unidad.EsAlmacen && datos.PrecioUnitario is null)
            throw EscrituraInventario.Invalido("precioUnitario", "Escribe el precio del producto.");

        var inventario = new Inventario
        {
            FarmaciaId = unidad.EsAlmacen ? null : unidad.Id,
            AlmacenId = unidad.EsAlmacen ? unidad.Id : null,
            ProductoId = producto.Id,
            Producto = producto,
        };
        db.Inventarios.Add(inventario);
        return inventario;
    }

    private LoteInventario LoteDeEntrada(Inventario inventario, RegistrarMovimientoRequest datos, DateOnly hoy)
    {
        var codigo = datos.CodigoLote!.Trim().ToUpperInvariant();
        var lote = inventario.Lotes.SingleOrDefault(l => l.Codigo == codigo);

        if (lote is null)
        {
            if (datos.FechaVencimiento is null && inventario.Producto.Tipo == TipoProducto.Medicamento)
                throw EscrituraInventario.Invalido("fechaVencimiento", "Indica la fecha de vencimiento del lote.");
            lote = new LoteInventario
            {
                InventarioId = inventario.Id,
                Codigo = codigo,
                FechaVencimiento = datos.FechaVencimiento,
            };
            // Add explícito: con la clave ya puesta, EF tomaría un lote agregado a la colección por existente
            db.LotesInventario.Add(lote);
        }
        else if (datos.FechaVencimiento is { } fecha && fecha != lote.FechaVencimiento)
        {
            throw EscrituraInventario.Invalido(
                "fechaVencimiento", $"El lote {codigo} ya está registrado con otra fecha de vencimiento.");
        }

        if (lote.EstaVencido(hoy))
            throw EscrituraInventario.Invalido("fechaVencimiento", "No se puede dar entrada a un lote vencido.");
        return lote;
    }

    private static LoteInventario LoteExistente(
        Inventario inventario, RegistrarMovimientoRequest datos, DateOnly hoy)
    {
        var lote = inventario.Lotes.SingleOrDefault(l => l.Id == datos.LoteId)
            ?? throw new NoEncontradoException("Ese lote no pertenece al producto.");

        if (datos.Tipo == TipoMovimiento.SalidaDispensacion && lote.EstaVencido(hoy))
            throw EscrituraInventario.Invalido("loteId", "El lote está vencido: no se puede dispensar. Dale de baja.");
        if (datos.Tipo != TipoMovimiento.AjustePositivo && datos.Cantidad > lote.Cantidad)
            throw EscrituraInventario.Invalido("cantidad", $"En ese lote solo quedan {lote.Cantidad:0.##}.");
        return lote;
    }

    private static string? Normalizar(string? valor) => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
}
