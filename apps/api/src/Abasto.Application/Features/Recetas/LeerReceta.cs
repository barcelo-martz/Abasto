using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Catalogo;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Recetas;

/// <param name="Linea">Renglón de la receta donde se reconoció, para que la persona lo compare.</param>
/// <param name="Opciones">Productos posibles, el sugerido primero.</param>
public sealed record MedicamentoLeidoDto(string Linea, decimal Confianza, IReadOnlyList<ProductoResumenDto> Opciones);

/// <param name="TextoLeido">Lo que se leyó en la foto. Se devuelve solo a quien la subió y no se guarda.</param>
public sealed record LecturaRecetaDto(
    string Proveedor, string TextoLeido, IReadOnlyList<MedicamentoLeidoDto> Medicamentos);

/// <summary>
/// Lee los medicamentos de la foto de una receta. Ni la imagen ni el texto se guardan: la persona revisa
/// la lista y decide qué buscar.
/// </summary>
public sealed record LeerRecetaCommand(byte[] Imagen) : IRequest<LecturaRecetaDto>;

public static class FormatoImagen
{
    public const int TamanoMaximo = 8 * 1024 * 1024;

    /// <summary>El tipo según los primeros bytes: la extensión del nombre no garantiza nada.</summary>
    public static string? Detectar(ReadOnlySpan<byte> datos) => datos switch
    {
        [0xFF, 0xD8, 0xFF, ..] => "image/jpeg",
        [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, ..] => "image/png",
        [0x52, 0x49, 0x46, 0x46, _, _, _, _, 0x57, 0x45, 0x42, 0x50, ..] => "image/webp",
        _ => null,
    };
}

public sealed class LeerRecetaValidator : AbstractValidator<LeerRecetaCommand>
{
    public LeerRecetaValidator()
    {
        RuleFor(x => x.Imagen).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Elige la foto de la receta.")
            .Must(i => i.Length <= FormatoImagen.TamanoMaximo).WithMessage("La foto pesa más de 8 MB.")
            .Must(i => FormatoImagen.Detectar(i) is not null).WithMessage("Usa una foto en JPG, PNG o WebP.")
            .OverridePropertyName("imagen");
    }
}

public sealed class LeerRecetaHandler(IAbastoDbContext db, ILectorReceta lector, TimeProvider reloj)
    : IRequestHandler<LeerRecetaCommand, LecturaRecetaDto>
{
    private const int MaximoTexto = 4000;

    public async Task<LecturaRecetaDto> Handle(LeerRecetaCommand cmd, CancellationToken ct)
    {
        string texto;
        try
        {
            texto = await lector.LeerTextoAsync(cmd.Imagen, FormatoImagen.Detectar(cmd.Imagen)!, ct);
        }
        catch (LectorRecetaNoDisponibleException)
        {
            throw new ServicioNoDisponibleException(
                "El lector de recetas no está disponible en este momento. Escribe los medicamentos a mano.");
        }

        texto = texto.Replace("\r", "").Trim();
        if (texto.Count(char.IsLetter) < 3)
            throw new NoProcesableException(
                "No pudimos leer la receta. Prueba con una foto más nítida, con buena luz y sin sombras, " +
                "o escribe los medicamentos a mano.");

        var catalogo = await db.Productos.AsNoTracking()
            .Where(p => p.Activo)
            .Select(p => new ProductoCotejable(
                p.Id, p.Nombre, p.NombreComercial, p.Concentracion,
                p.PrincipiosActivos.Select(pa => pa.PrincipioActivo.Nombre).ToList()))
            .ToListAsync(ct);
        var reconocidos = CotejadorReceta.Cotejar(texto, catalogo);

        var ids = reconocidos.SelectMany(r => r.Opciones).Distinct().ToList();
        var hoy = reloj.HoyEnCuba();
        var resumenes = await db.Productos.AsNoTracking()
            .Where(p => ids.Contains(p.Id))
            .Select(p => new ProductoResumenDto(
                p.Id,
                p.Codigo,
                p.Nombre,
                p.NombreComercial,
                p.Tipo,
                p.Categoria.Nombre,
                p.FormaFarmaceutica,
                p.ViaAdministracion,
                p.Concentracion,
                p.Presentacion,
                p.UnidadInventario,
                p.RequiereReceta,
                p.PrincipiosActivos
                    .OrderBy(pa => pa.PrincipioActivo.Nombre)
                    .Select(pa => pa.PrincipioActivo.Nombre)
                    .ToList(),
                db.Inventarios.Count(i => i.ProductoId == p.Id && i.FarmaciaId != null
                    && i.Cantidad > i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad))))
            .ToDictionaryAsync(p => p.Id, ct);

        return new LecturaRecetaDto(
            lector.Proveedor,
            texto.Length > MaximoTexto ? texto[..MaximoTexto] : texto,
            reconocidos
                .Select(r => new MedicamentoLeidoDto(r.Linea, r.Confianza, r.Opciones.Select(id => resumenes[id]).ToList()))
                .ToList());
    }
}
