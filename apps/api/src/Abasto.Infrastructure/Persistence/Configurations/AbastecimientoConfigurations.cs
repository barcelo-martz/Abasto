using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Conventions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Abasto.Infrastructure.Persistence.Configurations;

public class CicloAbastecimientoConfiguration : IEntityTypeConfiguration<CicloAbastecimiento>
{
    public void Configure(EntityTypeBuilder<CicloAbastecimiento> b)
    {
        b.ToTable("ciclos_abastecimiento", t =>
        {
            t.CheckEnum(typeof(EstadoCiclo), "ciclos_abastecimiento", "estado");
            t.HasCheckConstraint("ck_ciclos_abastecimiento_fechas", "fecha_fin >= fecha_inicio");
        });
        b.Property(x => x.Nombre).HasMaxLength(150).IsRequired();
    }
}

public class DistribucionConfiguration : IEntityTypeConfiguration<Distribucion>
{
    internal const string SecuenciaCodigo = "distribuciones_codigo_seq";

    public void Configure(EntityTypeBuilder<Distribucion> b)
    {
        b.ToTable("distribuciones", t => t.CheckEnum(typeof(EstadoDistribucion), "distribuciones", "estado"));
        // Lo numera la base de datos: dos almacenes pueden registrar a la vez sin chocar
        b.Property(x => x.Codigo).HasMaxLength(30).IsRequired().HasDefaultValueSql(
            $"'D-' || lpad(nextval('{SecuenciaCodigo}')::text, 6, '0')");
        b.Property(x => x.MontoTotal).HasPrecision(14, 2);
        b.Property(x => x.Observaciones).HasMaxLength(500);
        b.Property(x => x.NotaCierre).HasMaxLength(500);
        // Impide que se confirme y se cancele a la vez
        b.Property<uint>("xmin").HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
        b.HasIndex(x => new { x.FarmaciaId, x.Estado });
        b.HasIndex(x => x.Codigo).IsUnique();
        b.HasMany(x => x.Detalles).WithOne().HasForeignKey(d => d.DistribucionId)
            .OnDelete(DeleteBehavior.Cascade);
        b.Ref<Distribucion, CicloAbastecimiento>(nameof(Distribucion.CicloId));
        b.HasOne(x => x.Almacen).WithMany().HasForeignKey(x => x.AlmacenId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Farmacia).WithMany().HasForeignKey(x => x.FarmaciaId).OnDelete(DeleteBehavior.Restrict);
        b.Ref<Distribucion, Usuario>(nameof(Distribucion.RegistradaPorId));
        b.Ref<Distribucion, Usuario>(nameof(Distribucion.ConfirmadaPorId));
    }
}

public class DistribucionDetalleConfiguration : IEntityTypeConfiguration<DistribucionDetalle>
{
    public void Configure(EntityTypeBuilder<DistribucionDetalle> b)
    {
        b.ToTable("distribuciones_detalle");
        b.Property(x => x.CantidadEnviada).HasPrecision(14, 2);
        b.Property(x => x.CantidadRecibida).HasPrecision(14, 2);
        b.Property(x => x.PrecioUnitario).HasPrecision(14, 2);
        b.Property(x => x.MontoTotal).HasPrecision(14, 2);
        b.Property(x => x.CodigoLote).HasMaxLength(50).IsRequired();
        b.HasIndex(x => new { x.DistribucionId, x.ProductoId, x.CodigoLote }).IsUnique();
        b.HasOne(x => x.Producto).WithMany().HasForeignKey(x => x.ProductoId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class TrasladoConfiguration : IEntityTypeConfiguration<Traslado>
{
    internal const string SecuenciaCodigo = "traslados_codigo_seq";

    public void Configure(EntityTypeBuilder<Traslado> b)
    {
        b.ToTable("traslados", t =>
        {
            t.CheckEnum(typeof(EstadoTraslado), "traslados", "estado");
            t.HasCheckConstraint("ck_traslados_origen_destino", "farmacia_origen_id <> farmacia_destino_id");
        });
        // Lo numera la base de datos: dos farmacias pueden pedir a la vez sin chocar
        b.Property(x => x.Codigo).HasMaxLength(30).IsRequired().HasDefaultValueSql(
            $"'T-' || lpad(nextval('{SecuenciaCodigo}')::text, 6, '0')");
        b.Property(x => x.Motivo).HasMaxLength(300).IsRequired();
        // Impide que se apruebe y se cancele a la vez
        b.Property<uint>("xmin").HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
        b.HasIndex(x => new { x.FarmaciaDestinoId, x.Estado });
        b.Property(x => x.ComentarioResolucion).HasMaxLength(500);
        b.HasIndex(x => x.Codigo).IsUnique();
        b.HasMany(x => x.Detalles).WithOne().HasForeignKey(d => d.TrasladoId)
            .OnDelete(DeleteBehavior.Cascade);
        b.Ref<Traslado, Farmacia>(nameof(Traslado.FarmaciaOrigenId));
        b.Ref<Traslado, Farmacia>(nameof(Traslado.FarmaciaDestinoId));
        b.Ref<Traslado, Usuario>(nameof(Traslado.SolicitadoPorId));
        b.Ref<Traslado, Usuario>(nameof(Traslado.AprobadoPorId));
    }
}

public class TrasladoDetalleConfiguration : IEntityTypeConfiguration<TrasladoDetalle>
{
    public void Configure(EntityTypeBuilder<TrasladoDetalle> b)
    {
        b.ToTable("traslados_detalle");
        b.Property(x => x.CantidadSolicitada).HasPrecision(14, 2);
        b.Property(x => x.CantidadAprobada).HasPrecision(14, 2);
        b.Property(x => x.CantidadRecibida).HasPrecision(14, 2);
        b.HasIndex(x => new { x.TrasladoId, x.ProductoId }).IsUnique();
        b.Ref<TrasladoDetalle, Producto>(nameof(TrasladoDetalle.ProductoId));
    }
}

public class RemisionCronicaConfiguration : IEntityTypeConfiguration<RemisionCronica>
{
    public void Configure(EntityTypeBuilder<RemisionCronica> b)
    {
        b.ToTable("remisiones_cronicas", t =>
        {
            t.CheckEnum(typeof(EstadoRemision), "remisiones_cronicas", "estado");
            t.HasCheckConstraint("ck_remisiones_cronicas_origen_destino", "farmacia_origen_id <> farmacia_destino_id");
        });
        b.Property(x => x.Codigo).HasMaxLength(30).IsRequired();
        b.Property(x => x.CodigoReferencia).HasMaxLength(50).IsRequired();
        b.Property(x => x.Motivo).HasMaxLength(300);
        b.HasIndex(x => x.Codigo).IsUnique();
        b.Ref<RemisionCronica, Farmacia>(nameof(RemisionCronica.FarmaciaOrigenId));
        b.Ref<RemisionCronica, Farmacia>(nameof(RemisionCronica.FarmaciaDestinoId));
        b.Ref<RemisionCronica, Producto>(nameof(RemisionCronica.ProductoId));
        b.Ref<RemisionCronica, Usuario>(nameof(RemisionCronica.AprobadaPorId));
    }
}
