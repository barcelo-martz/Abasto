using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Abasto.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBusquedaTolerante : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:PostgresExtension:fuzzystrmatch", ",,")
                .Annotation("Npgsql:PostgresExtension:postgis", ",,")
                .Annotation("Npgsql:PostgresExtension:unaccent", ",,")
                .OldAnnotation("Npgsql:PostgresExtension:postgis", ",,");

            migrationBuilder.Sql("""
                CREATE FUNCTION normalizar_texto(texto text) RETURNS text
                LANGUAGE sql STABLE STRICT PARALLEL SAFE AS $$
                    SELECT lower(unaccent(texto));
                $$;
                """);

            // Menor distancia entre el término y cada palabra del texto. Desde seis letras también vale
            // el comienzo de la palabra, para acertar mientras todavía se está escribiendo.
            migrationBuilder.Sql("""
                CREATE FUNCTION distancia_texto(termino text, texto text) RETURNS integer
                LANGUAGE sql STABLE STRICT PARALLEL SAFE AS $$
                    SELECT min(least(
                        levenshtein(t.valor, left(p.palabra, 60)),
                        CASE WHEN length(t.valor) >= 6 AND length(p.palabra) > length(t.valor) THEN least(
                            levenshtein(t.valor, left(p.palabra, length(t.valor))),
                            levenshtein(t.valor, left(p.palabra, length(t.valor) + 1)))
                        END))
                    FROM (SELECT left(normalizar_texto(termino), 60) AS valor) t,
                        regexp_split_to_table(normalizar_texto(texto), '[^a-z0-9]+') AS p(palabra)
                    WHERE p.palabra <> '';
                $$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP FUNCTION distancia_texto(text, text);");
            migrationBuilder.Sql("DROP FUNCTION normalizar_texto(text);");

            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:PostgresExtension:postgis", ",,")
                .OldAnnotation("Npgsql:PostgresExtension:fuzzystrmatch", ",,")
                .OldAnnotation("Npgsql:PostgresExtension:postgis", ",,")
                .OldAnnotation("Npgsql:PostgresExtension:unaccent", ",,");
        }
    }
}
