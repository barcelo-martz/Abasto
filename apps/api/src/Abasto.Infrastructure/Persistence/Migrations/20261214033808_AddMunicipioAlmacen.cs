using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Abasto.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddMunicipioAlmacen : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "municipio_id",
                table: "almacenes",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_almacenes_municipio_id",
                table: "almacenes",
                column: "municipio_id");

            migrationBuilder.AddForeignKey(
                name: "fk_almacenes_municipios_municipio_id",
                table: "almacenes",
                column: "municipio_id",
                principalTable: "municipios",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_almacenes_municipios_municipio_id",
                table: "almacenes");

            migrationBuilder.DropIndex(
                name: "ix_almacenes_municipio_id",
                table: "almacenes");

            migrationBuilder.DropColumn(
                name: "municipio_id",
                table: "almacenes");
        }
    }
}
