using Abasto.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Common.Abstractions;

public interface IAbastoDbContext
{
    DbSet<Provincia> Provincias { get; }
    DbSet<Municipio> Municipios { get; }
    DbSet<Usuario> Usuarios { get; }
    DbSet<RefreshToken> RefreshTokens { get; }
    DbSet<TokenUsuario> TokensUsuario { get; }
    DbSet<AuditLog> AuditLogs { get; }
    DbSet<ParametroSistema> ParametrosSistema { get; }
    DbSet<HorarioFarmacia> HorariosFarmacia { get; }
    DbSet<Farmacia> Farmacias { get; }
    DbSet<Almacen> Almacenes { get; }
    DbSet<Categoria> Categorias { get; }
    DbSet<PrincipioActivo> PrincipiosActivos { get; }
    DbSet<Producto> Productos { get; }
    DbSet<ProductoPrincipioActivo> ProductosPrincipiosActivos { get; }
    DbSet<GuiaProducto> GuiasProducto { get; }
    DbSet<Inventario> Inventarios { get; }
    DbSet<LoteInventario> LotesInventario { get; }
    DbSet<MovimientoInventario> MovimientosInventario { get; }
    DbSet<ImportacionInventario> ImportacionesInventario { get; }
    DbSet<Distribucion> Distribuciones { get; }
    DbSet<DistribucionDetalle> DistribucionesDetalle { get; }
    DbSet<OperacionSync> OperacionesSync { get; }
    DbSet<AlternativaProducto> AlternativasProducto { get; }
    DbSet<AlertaTemprana> AlertasTempranas { get; }
    DbSet<Traslado> Traslados { get; }
    DbSet<TrasladoDetalle> TrasladosDetalle { get; }
    DbSet<Notificacion> Notificaciones { get; }
    DbSet<SuscripcionAlerta> SuscripcionesAlerta { get; }
    DbSet<MensajeContacto> MensajesContacto { get; }
    DbSet<BusquedaRegistro> BusquedasRegistro { get; }
    DbSet<Favorito> Favoritos { get; }
    DbSet<ListaMedicamentos> ListasMedicamentos { get; }
    DbSet<ListaMedicamentosItem> ListasMedicamentosItems { get; }
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
