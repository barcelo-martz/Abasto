using Abasto.Application.Common.Security;
using Abasto.Application.Features.Existencias;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Lo común a la carga de existencias de farmacias y almacenes.</summary>
internal static class ArchivoImportacion
{
    public const int TamanoMaximo = 2 * 1024 * 1024;

    public static async Task<IActionResult> Procesar(
        ControllerBase controlador, ISender mediador, Unidad unidad, IFormFile? archivo, bool aplicar,
        CancellationToken ct)
    {
        if (archivo is null || archivo.Length == 0)
            return Invalido(controlador, "Elige un archivo .csv o .xlsx con las existencias.");
        if (archivo.Length > TamanoMaximo)
            return Invalido(controlador, "El archivo pesa más de 2 MB. Divídelo en partes.");

        await using var contenido = archivo.OpenReadStream();
        return controlador.Ok(await mediador.Send(
            new ImportarExistenciasCommand(unidad, archivo.FileName, contenido, aplicar), ct));
    }

    private static IActionResult Invalido(ControllerBase controlador, string mensaje)
    {
        controlador.ModelState.AddModelError("archivo", mensaje);
        return controlador.ValidationProblem(controlador.ModelState);
    }
}
