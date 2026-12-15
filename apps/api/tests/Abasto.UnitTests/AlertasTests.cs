using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Domain.Events;
using Abasto.Domain.Rules;

namespace Abasto.UnitTests;

public class AlertasTests
{
    private static readonly DateOnly Hoy = new(2026, 12, 1);

    [Theory]
    [InlineData(EstadoDisponibilidad.Agotado, TipoAlerta.Agotado, SeveridadAlerta.Critica)]
    [InlineData(EstadoDisponibilidad.BajoStock, TipoAlerta.MinimoAlcanzado, SeveridadAlerta.Alta)]
    public void Cada_estado_crea_su_alerta(EstadoDisponibilidad estado, TipoAlerta tipo, SeveridadAlerta severidad)
    {
        var evento = new ExistenciaActualizada(Guid.NewGuid(), Guid.NewGuid(), estado);

        var alerta = FabricaAlertas.Crear(evento)!;

        Assert.Equal((evento.FarmaciaId, evento.ProductoId), (alerta.FarmaciaId, alerta.ProductoId));
        Assert.Equal((tipo, severidad, EstadoAlerta.Abierta), (alerta.Tipo, alerta.Severidad, alerta.Estado));
    }

    [Fact]
    public void Con_existencia_suficiente_no_hay_alerta() =>
        Assert.Null(FabricaAlertas.Crear(
            new ExistenciaActualizada(Guid.NewGuid(), Guid.NewGuid(), EstadoDisponibilidad.Disponible)));

    [Fact]
    public void Una_farmacia_avisa_del_cambio_una_sola_vez_y_un_almacen_no_avisa()
    {
        var farmacia = new Inventario { FarmaciaId = Guid.NewGuid(), ProductoId = Guid.NewGuid() };
        var almacen = new Inventario { AlmacenId = Guid.NewGuid(), ProductoId = Guid.NewGuid() };

        farmacia.AjustarLimites(5, null, Hoy, 20);
        almacen.AjustarLimites(5, null, Hoy, 20);

        Assert.Equal(
            new ExistenciaActualizada(farmacia.FarmaciaId!.Value, farmacia.ProductoId, EstadoDisponibilidad.Agotado),
            farmacia.RetirarEvento());
        Assert.Null(farmacia.RetirarEvento());
        Assert.Null(almacen.RetirarEvento());
    }
}
