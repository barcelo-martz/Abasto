using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Abasto.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddMensajesContacto : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "correo",
                table: "mensajes_contacto",
                newName: "contacto");

            migrationBuilder.AlterColumn<string>(
                name: "respuesta",
                table: "mensajes_contacto",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "mensaje",
                table: "mensajes_contacto",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.CreateIndex(
                name: "ix_mensajes_contacto_creado_en",
                table: "mensajes_contacto",
                column: "creado_en");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_mensajes_contacto_creado_en",
                table: "mensajes_contacto");

            migrationBuilder.RenameColumn(
                name: "contacto",
                table: "mensajes_contacto",
                newName: "correo");

            migrationBuilder.AlterColumn<string>(
                name: "respuesta",
                table: "mensajes_contacto",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(2000)",
                oldMaxLength: 2000,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "mensaje",
                table: "mensajes_contacto",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(2000)",
                oldMaxLength: 2000);
        }
    }
}
