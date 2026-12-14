using System.Data.Common;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Common.Extensions;

public static class GuardadoExtensions
{
    private const string ViolacionDeUnicidad = "23505";

    /// <summary>Guarda y convierte los choques entre operaciones simultáneas en un conflicto que se puede reintentar.</summary>
    public static async Task GuardarAsync(this IAbastoDbContext db, string mensajeConflicto, CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (
            ex is DbUpdateConcurrencyException
            || ex.InnerException is DbException { SqlState: ViolacionDeUnicidad })
        {
            throw new ConflictoException(mensajeConflicto);
        }
    }

    /// <summary>Error de un campo que solo se puede comprobar consultando la base de datos.</summary>
    public static ValidationException ErrorDeCampo(string campo, string mensaje) =>
        new([new ValidationFailure(campo, mensaje)]);

    public static string? NuloSiVacio(this string? valor) =>
        string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
}
