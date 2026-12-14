using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Abasto.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDistribucionesAlmacen : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_distribuciones_detalle_distribucion_id_producto_id",
                table: "distribuciones_detalle");

            migrationBuilder.DropIndex(
                name: "ix_distribuciones_farmacia_id",
                table: "distribuciones");

            migrationBuilder.CreateSequence(
                name: "distribuciones_codigo_seq");

            migrationBuilder.AlterColumn<Guid>(
                name: "farmacia_id",
                table: "operaciones_sync",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AddColumn<Guid>(
                name: "almacen_id",
                table: "operaciones_sync",
                type: "uuid",
                nullable: true);

            // PostgreSQL no cambia el tipo de una columna de la que depende otra calculada: se quita y se vuelve a crear
            migrationBuilder.DropColumn(name: "monto_total", table: "inventarios");

            migrationBuilder.AlterColumn<decimal>(
                name: "precio_unitario",
                table: "inventarios",
                type: "numeric(20,8)",
                precision: 20,
                scale: 8,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(14,2)",
                oldPrecision: 14,
                oldScale: 2);

            migrationBuilder.AddColumn<decimal>(
                name: "monto_total",
                table: "inventarios",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: false,
                computedColumnSql: "cantidad * precio_unitario",
                stored: true);

            migrationBuilder.AddColumn<string>(
                name: "codigo_lote",
                table: "distribuciones_detalle",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateOnly>(
                name: "fecha_vencimiento",
                table: "distribuciones_detalle",
                type: "date",
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "codigo",
                table: "distribuciones",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValueSql: "'D-' || lpad(nextval('distribuciones_codigo_seq')::text, 6, '0')",
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30);

            migrationBuilder.AddColumn<string>(
                name: "nota_cierre",
                table: "distribuciones",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_operaciones_sync_almacen_id",
                table: "operaciones_sync",
                column: "almacen_id");

            migrationBuilder.AddCheckConstraint(
                name: "ck_operaciones_sync_unidad",
                table: "operaciones_sync",
                sql: "num_nonnulls(farmacia_id, almacen_id) = 1");

            migrationBuilder.CreateIndex(
                name: "ix_distribuciones_detalle_distribucion_id_producto_id_codigo_l",
                table: "distribuciones_detalle",
                columns: new[] { "distribucion_id", "producto_id", "codigo_lote" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_distribuciones_farmacia_id_estado",
                table: "distribuciones",
                columns: new[] { "farmacia_id", "estado" });

            migrationBuilder.AddForeignKey(
                name: "fk_operaciones_sync_almacenes_almacen_id",
                table: "operaciones_sync",
                column: "almacen_id",
                principalTable: "almacenes",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_operaciones_sync_almacenes_almacen_id",
                table: "operaciones_sync");

            migrationBuilder.DropIndex(
                name: "ix_operaciones_sync_almacen_id",
                table: "operaciones_sync");

            migrationBuilder.DropCheckConstraint(
                name: "ck_operaciones_sync_unidad",
                table: "operaciones_sync");

            migrationBuilder.DropIndex(
                name: "ix_distribuciones_detalle_distribucion_id_producto_id_codigo_l",
                table: "distribuciones_detalle");

            migrationBuilder.DropIndex(
                name: "ix_distribuciones_farmacia_id_estado",
                table: "distribuciones");

            migrationBuilder.DropColumn(
                name: "almacen_id",
                table: "operaciones_sync");

            migrationBuilder.DropColumn(
                name: "codigo_lote",
                table: "distribuciones_detalle");

            migrationBuilder.DropColumn(
                name: "fecha_vencimiento",
                table: "distribuciones_detalle");

            migrationBuilder.DropColumn(
                name: "nota_cierre",
                table: "distribuciones");

            migrationBuilder.DropSequence(
                name: "distribuciones_codigo_seq");

            migrationBuilder.AlterColumn<Guid>(
                name: "farmacia_id",
                table: "operaciones_sync",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.DropColumn(name: "monto_total", table: "inventarios");

            migrationBuilder.AlterColumn<decimal>(
                name: "precio_unitario",
                table: "inventarios",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(20,8)",
                oldPrecision: 20,
                oldScale: 8);

            migrationBuilder.AddColumn<decimal>(
                name: "monto_total",
                table: "inventarios",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: false,
                computedColumnSql: "cantidad * precio_unitario",
                stored: true);

            migrationBuilder.AlterColumn<string>(
                name: "codigo",
                table: "distribuciones",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30,
                oldDefaultValueSql: "'D-' || lpad(nextval('distribuciones_codigo_seq')::text, 6, '0')");

            migrationBuilder.CreateIndex(
                name: "ix_distribuciones_detalle_distribucion_id_producto_id",
                table: "distribuciones_detalle",
                columns: new[] { "distribucion_id", "producto_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_distribuciones_farmacia_id",
                table: "distribuciones",
                column: "farmacia_id");
        }
    }
}
