using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Abasto.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTrasladosFarmacias : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_traslados_farmacia_destino_id",
                table: "traslados");

            migrationBuilder.CreateSequence(
                name: "traslados_codigo_seq");

            migrationBuilder.AlterColumn<string>(
                name: "codigo",
                table: "traslados",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValueSql: "'T-' || lpad(nextval('traslados_codigo_seq')::text, 6, '0')",
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30);

            migrationBuilder.CreateIndex(
                name: "ix_traslados_farmacia_destino_id_estado",
                table: "traslados",
                columns: new[] { "farmacia_destino_id", "estado" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_traslados_farmacia_destino_id_estado",
                table: "traslados");

            migrationBuilder.DropSequence(
                name: "traslados_codigo_seq");

            migrationBuilder.AlterColumn<string>(
                name: "codigo",
                table: "traslados",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30,
                oldDefaultValueSql: "'T-' || lpad(nextval('traslados_codigo_seq')::text, 6, '0')");

            migrationBuilder.CreateIndex(
                name: "ix_traslados_farmacia_destino_id",
                table: "traslados",
                column: "farmacia_destino_id");
        }
    }
}
