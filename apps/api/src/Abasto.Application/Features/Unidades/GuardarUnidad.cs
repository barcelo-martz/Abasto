using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Extensions;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.Application.Features.Unidades;

/// <summary>Lo que comparten una farmacia y un almacén.</summary>
public interface IDatosUnidad
{
    string Codigo { get; }
    string Nombre { get; }
    string Direccion { get; }
    string? Telefono { get; }
    EstadoUnidad Estado { get; }
    Guid? MunicipioId { get; }
    double? Latitud { get; }
    double? Longitud { get; }
}

public interface IGuardarUnidad
{
    IDatosUnidad Unidad { get; }
}

public abstract class GuardarUnidadValidator<T> : AbstractValidator<T> where T : IGuardarUnidad
{
    protected GuardarUnidadValidator()
    {
        RuleFor(x => x.Unidad.Codigo).NotEmpty().WithMessage("Escribe el código.")
            .MaximumLength(30).OverridePropertyName("codigo");
        RuleFor(x => x.Unidad.Nombre).NotEmpty().WithMessage("Escribe el nombre.")
            .MaximumLength(150).OverridePropertyName("nombre");
        RuleFor(x => x.Unidad.Direccion).NotEmpty().WithMessage("Escribe la dirección.")
            .MaximumLength(250).OverridePropertyName("direccion");
        RuleFor(x => x.Unidad.Telefono).MaximumLength(30).OverridePropertyName("telefono");
        RuleFor(x => x.Unidad.Estado).IsInEnum().OverridePropertyName("estado");
        RuleFor(x => x.Unidad.MunicipioId).NotEmpty().WithMessage("Elige el municipio.")
            .OverridePropertyName("municipioId");
        // Los límites de Cuba descubren el error más común: latitud y longitud intercambiadas o sin signo
        RuleFor(x => x.Unidad.Latitud).NotNull().WithMessage("Indica la ubicación.")
            .InclusiveBetween(19.5, 23.6).WithMessage("La latitud debe estar en Cuba, entre 19,5 y 23,6.")
            .OverridePropertyName("latitud");
        RuleFor(x => x.Unidad.Longitud).NotNull().WithMessage("Indica la ubicación.")
            .InclusiveBetween(-85.2, -73.9).WithMessage("La longitud debe estar en Cuba, entre -85,2 y -73,9.")
            .OverridePropertyName("longitud");
    }
}

internal static class EscrituraUnidad
{
    public const string CodigoRepetido = "Ese código ya está en uso.";
    public const string Conflicto = "Otra persona guardó cambios a la vez. Inténtalo de nuevo.";

    public static string CodigoNormalizado(this IDatosUnidad datos) => datos.Codigo.Trim().ToUpperInvariant();

    public static Point Punto(this IDatosUnidad datos) =>
        new(datos.Longitud!.Value, datos.Latitud!.Value) { SRID = 4326 };

    // PostGIS no extrae coordenadas de una columna geography: al ser métodos propios, EF los ejecuta
    // en memoria sobre el punto ya leído
    public static double Latitud(Point punto) => punto.Y;
    public static double Longitud(Point punto) => punto.X;

    public static async Task<Municipio> MunicipioAsync(
        this IAbastoDbContext db, IDatosUnidad datos, CancellationToken ct) =>
        await db.Municipios.SingleOrDefaultAsync(m => m.Id == datos.MunicipioId, ct)
        ?? throw GuardadoExtensions.ErrorDeCampo("municipioId", "El municipio no existe.");
}
