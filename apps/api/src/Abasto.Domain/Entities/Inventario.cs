using Abasto.Domain.Common;
using Abasto.Domain.Enums;
using Abasto.Domain.Events;
using Abasto.Domain.Rules;

namespace Abasto.Domain.Entities;

public class Inventario : EntidadBase
{
    public Guid? FarmaciaId { get; set; }
    public Guid? AlmacenId { get; set; }
    public Guid ProductoId { get; set; }
    public decimal Cantidad { get; set; }
    public decimal PrecioUnitario { get; set; }
    public decimal MontoTotal { get; private set; }
    public decimal? Minimo { get; set; }
    public decimal? Maximo { get; set; }
    public EstadoDisponibilidad EstadoDisponibilidad { get; set; }
    public NivelConfianza NivelConfianza { get; set; }
    public OrigenDato OrigenDato { get; set; }
    public DateTime UltimaActualizacionEn { get; set; }
    public Guid? ActualizadoPorId { get; set; }
    /// <summary>Dónde se guarda en la unidad, por ejemplo «Estante B-04».</summary>
    public string? Ubicacion { get; set; }

    public Farmacia? Farmacia { get; set; }
    public Almacen? Almacen { get; set; }
    public Producto Producto { get; set; } = null!;
    public ICollection<MovimientoInventario> Movimientos { get; set; } = [];
    public ICollection<LoteInventario> Lotes { get; set; } = [];

    /// <summary>Existencia de lotes ya vencidos: está en el estante, pero no se puede entregar.</summary>
    public decimal CantidadVencida(DateOnly hoy) =>
        Lotes.Where(l => l.EstaVencido(hoy)).Sum(l => l.Cantidad);

    /// <summary>
    /// Reparte el monto de lo que entra con el de lo que ya había: el precio pasa a ser el costo promedio.
    /// Se llama antes de aplicar la entrada.
    /// </summary>
    public void PromediarPrecio(decimal cantidad, decimal monto) =>
        PrecioUnitario = Math.Round((Cantidad * PrecioUnitario + monto) / (Cantidad + cantidad), 8);

    /// <summary>
    /// Aplica un movimiento sobre un lote y deja al día la existencia total, que siempre es la suma de los lotes.
    /// Requiere los lotes cargados.
    /// </summary>
    public MovimientoInventario AplicarMovimiento(
        LoteInventario lote, TipoMovimiento tipo, decimal cantidad, string? motivo, Guid usuarioId,
        DateTime ahora, Guid? idCliente = null)
    {
        if (cantidad <= 0) throw new ArgumentOutOfRangeException(nameof(cantidad));
        var cambio = ReglasInventario.EsEntrada(tipo) ? cantidad : -cantidad;
        if (lote.Cantidad + cambio < 0)
            throw new InvalidOperationException("El movimiento dejaría el lote con existencia negativa.");

        var anterior = Cantidad;
        lote.Cantidad += cambio;
        Cantidad += cambio;

        return new MovimientoInventario
        {
            InventarioId = Id,
            LoteId = lote.Id,
            Tipo = tipo,
            Cantidad = cantidad,
            CantidadAnterior = anterior,
            CantidadPosterior = Cantidad,
            PrecioUnitario = PrecioUnitario,
            MontoTotal = cantidad * PrecioUnitario,
            Motivo = motivo,
            OrigenDato = OrigenDato.Manual,
            IdCliente = idCliente,
            UsuarioId = usuarioId,
            FechaOperacion = ahora,
        };
    }

    /// <summary>
    /// Marca el dato como confirmado por la unidad en ese momento. Un cambio que llega tarde,
    /// porque se registró sin conexión, no atrasa una confirmación posterior.
    /// </summary>
    public void Confirmar(Guid usuarioId, DateTime momento, DateOnly hoy, int umbralBajoPct)
    {
        if (momento > UltimaActualizacionEn) UltimaActualizacionEn = momento;
        ActualizadoPorId = usuarioId;
        OrigenDato = OrigenDato.Manual;
        NivelConfianza = NivelConfianza.Verificada;
        RecalcularDisponibilidad(hoy, umbralBajoPct);
    }

    /// <summary>Cambia las asignaciones del producto. Requiere los lotes cargados.</summary>
    public void AjustarLimites(decimal? minimo, decimal? maximo, DateOnly hoy, int umbralBajoPct)
    {
        Minimo = minimo;
        Maximo = maximo;
        RecalcularDisponibilidad(hoy, umbralBajoPct);
    }

    private ExistenciaActualizada? _evento;

    /// <summary>Lo ocurrido desde la última vez que se retiró, para avisar a quien lo escucha. Nulo si nada cambió.</summary>
    public ExistenciaActualizada? RetirarEvento()
    {
        var evento = _evento;
        _evento = null;
        return evento;
    }

    private void RecalcularDisponibilidad(DateOnly hoy, int umbralBajoPct)
    {
        EstadoDisponibilidad = ReglasInventario.CalcularDisponibilidad(
            Cantidad - CantidadVencida(hoy), Minimo, Maximo, umbralBajoPct);
        if (FarmaciaId is { } farmaciaId)
            _evento = new ExistenciaActualizada(farmaciaId, ProductoId, EstadoDisponibilidad);
    }
}

/// <summary>Partida de un producto dentro de un inventario, con su propia cantidad y vencimiento.</summary>
public class LoteInventario : EntidadBase
{
    public Guid InventarioId { get; set; }
    public string Codigo { get; set; } = null!;
    /// <summary>Nulo en los insumos que no caducan.</summary>
    public DateOnly? FechaVencimiento { get; set; }
    public decimal Cantidad { get; set; }
    public Inventario Inventario { get; set; } = null!;

    public bool EstaVencido(DateOnly hoy) => FechaVencimiento < hoy;
}

public class MovimientoInventario : EntidadInmutable
{
    public Guid InventarioId { get; set; }
    public Guid? LoteId { get; set; }
    public TipoMovimiento Tipo { get; set; }
    public decimal Cantidad { get; set; }
    public decimal CantidadAnterior { get; set; }
    public decimal CantidadPosterior { get; set; }
    public decimal PrecioUnitario { get; set; }
    public decimal MontoTotal { get; set; }
    public string? Motivo { get; set; }
    public TipoReferenciaMovimiento? ReferenciaTipo { get; set; }
    public Guid? ReferenciaId { get; set; }
    public OrigenDato OrigenDato { get; set; }
    public Guid? IdCliente { get; set; }
    public Guid UsuarioId { get; set; }
    public DateTime FechaOperacion { get; set; }
    public Inventario Inventario { get; set; } = null!;
    public LoteInventario? Lote { get; set; }
}

public class ImportacionInventario : EntidadBase
{
    public Guid? FarmaciaId { get; set; }
    public Guid? AlmacenId { get; set; }
    public Guid UsuarioId { get; set; }
    public string NombreArchivo { get; set; } = null!;
    public FormatoArchivo Formato { get; set; }
    public EstadoImportacion Estado { get; set; }
    public int TotalFilas { get; set; }
    public int FilasValidas { get; set; }
    public int FilasConError { get; set; }
    public string? Errores { get; set; }
    public DateTime? AplicadaEn { get; set; }
}
