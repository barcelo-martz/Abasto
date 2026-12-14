using Abasto.Domain.Entities;
using Abasto.Domain.Enums;

namespace Abasto.UnitTests;

public class InventarioTests
{
    private static readonly DateTime Ahora = new(2026, 11, 20, 12, 0, 0, DateTimeKind.Utc);
    private static readonly DateOnly Hoy = new(2026, 11, 20);

    private static (Inventario Inventario, LoteInventario Lote) ConUnLote(decimal cantidad, DateOnly? vence = null)
    {
        var lote = new LoteInventario { Codigo = "L1", Cantidad = cantidad, FechaVencimiento = vence };
        return (new Inventario { Cantidad = cantidad, PrecioUnitario = 2, Lotes = [lote] }, lote);
    }

    [Theory]
    [InlineData(TipoMovimiento.EntradaDistribucion, 15)]
    [InlineData(TipoMovimiento.AjustePositivo, 15)]
    [InlineData(TipoMovimiento.SalidaDispensacion, 5)]
    [InlineData(TipoMovimiento.AjusteNegativo, 5)]
    [InlineData(TipoMovimiento.Baja, 5)]
    public void Un_movimiento_cambia_el_lote_y_el_total(TipoMovimiento tipo, int esperado)
    {
        var (inventario, lote) = ConUnLote(10);

        var movimiento = inventario.AplicarMovimiento(lote, tipo, 5, null, Guid.NewGuid(), Ahora);

        Assert.Equal(esperado, inventario.Cantidad);
        Assert.Equal(esperado, lote.Cantidad);
        Assert.Equal(10, movimiento.CantidadAnterior);
        Assert.Equal(esperado, movimiento.CantidadPosterior);
        Assert.Equal(10, movimiento.MontoTotal);
    }

    [Theory]
    [InlineData(10, EstadoDisponibilidad.BajoStock)]
    [InlineData(7, EstadoDisponibilidad.Disponible)]
    [InlineData(null, EstadoDisponibilidad.Disponible)]
    public void Ajustar_el_minimo_recalcula_el_estado(int? minimo, EstadoDisponibilidad esperado)
    {
        var (inventario, _) = ConUnLote(8);

        inventario.AjustarLimites(minimo, null, Hoy, 20);

        Assert.Equal(esperado, inventario.EstadoDisponibilidad);
    }

    [Fact]
    public void Un_lote_no_puede_quedar_en_negativo()
    {
        var (inventario, lote) = ConUnLote(3);

        Assert.Throws<InvalidOperationException>(() => inventario.AplicarMovimiento(
            lote, TipoMovimiento.SalidaDispensacion, 4, null, Guid.NewGuid(), Ahora));
        Assert.Equal(3, inventario.Cantidad);
    }

    [Fact]
    public void El_lote_se_puede_usar_hasta_el_dia_en_que_vence()
    {
        Assert.False(new LoteInventario { FechaVencimiento = Hoy }.EstaVencido(Hoy));
        Assert.True(new LoteInventario { FechaVencimiento = Hoy.AddDays(-1) }.EstaVencido(Hoy));
        Assert.False(new LoteInventario { FechaVencimiento = null }.EstaVencido(Hoy));
    }

    [Fact]
    public void Un_producto_con_todo_vencido_figura_agotado()
    {
        var (inventario, _) = ConUnLote(10, Hoy.AddDays(-1));

        inventario.Confirmar(Guid.NewGuid(), Ahora, Hoy, 20);

        Assert.Equal(EstadoDisponibilidad.Agotado, inventario.EstadoDisponibilidad);
        Assert.Equal(10, inventario.Cantidad);
    }
}
