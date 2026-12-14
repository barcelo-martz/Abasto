using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Abasto.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddLotesInventario : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "lote_id",
                table: "movimientos_inventario",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ubicacion",
                table: "inventarios",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "lotes_inventario",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    inventario_id = table.Column<Guid>(type: "uuid", nullable: false),
                    codigo = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    fecha_vencimiento = table.Column<DateOnly>(type: "date", nullable: true),
                    cantidad = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    creado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    actualizado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lotes_inventario", x => x.id);
                    table.CheckConstraint("ck_lotes_inventario_cantidad", "cantidad >= 0");
                    table.ForeignKey(
                        name: "fk_lotes_inventario_inventarios_inventario_id",
                        column: x => x.inventario_id,
                        principalTable: "inventarios",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_movimientos_inventario_lote_id",
                table: "movimientos_inventario",
                column: "lote_id");

            migrationBuilder.CreateIndex(
                name: "ix_lotes_inventario_fecha_vencimiento",
                table: "lotes_inventario",
                column: "fecha_vencimiento");

            migrationBuilder.CreateIndex(
                name: "ix_lotes_inventario_inventario_id_codigo",
                table: "lotes_inventario",
                columns: new[] { "inventario_id", "codigo" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "fk_movimientos_inventario_lotes_inventario_lote_id",
                table: "movimientos_inventario",
                column: "lote_id",
                principalTable: "lotes_inventario",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            // Lo que ya había en existencia no tiene lote conocido: se agrupa en uno genérico para
            // que la suma de los lotes coincida siempre con la cantidad del inventario.
            migrationBuilder.Sql("""
                INSERT INTO lotes_inventario
                    (id, inventario_id, codigo, fecha_vencimiento, cantidad, creado_en, actualizado_en)
                SELECT gen_random_uuid(), id, 'SIN-LOTE', NULL, cantidad, now(), now()
                FROM inventarios
                WHERE cantidad > 0;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_movimientos_inventario_lotes_inventario_lote_id",
                table: "movimientos_inventario");

            migrationBuilder.DropTable(
                name: "lotes_inventario");

            migrationBuilder.DropIndex(
                name: "ix_movimientos_inventario_lote_id",
                table: "movimientos_inventario");

            migrationBuilder.DropColumn(
                name: "lote_id",
                table: "movimientos_inventario");

            migrationBuilder.DropColumn(
                name: "ubicacion",
                table: "inventarios");
        }
    }
}
