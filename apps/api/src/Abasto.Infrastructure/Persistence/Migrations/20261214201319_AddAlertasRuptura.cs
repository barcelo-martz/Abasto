using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Abasto.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAlertasRuptura : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_alertas_tempranas_tipo",
                table: "alertas_tempranas");

            migrationBuilder.CreateIndex(
                name: "ix_alertas_tempranas_farmacia_id_producto_id_tipo",
                table: "alertas_tempranas",
                columns: new[] { "farmacia_id", "producto_id", "tipo" },
                unique: true,
                filter: "estado IN ('ABIERTA', 'RECONOCIDA')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_alertas_tempranas_tipo",
                table: "alertas_tempranas",
                sql: "tipo IN ('AGOTADO', 'MINIMO_ALCANZADO', 'RUPTURA_INMINENTE', 'DESABASTECIMIENTO_PROYECTADO', 'SOBRESTOCK')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_alertas_tempranas_farmacia_id_producto_id_tipo",
                table: "alertas_tempranas");

            migrationBuilder.DropCheckConstraint(
                name: "ck_alertas_tempranas_tipo",
                table: "alertas_tempranas");

            migrationBuilder.AddCheckConstraint(
                name: "ck_alertas_tempranas_tipo",
                table: "alertas_tempranas",
                sql: "tipo IN ('RUPTURA_INMINENTE', 'DESABASTECIMIENTO_PROYECTADO', 'SOBRESTOCK')");
        }
    }
}
