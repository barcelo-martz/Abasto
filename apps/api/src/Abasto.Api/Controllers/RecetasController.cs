using Abasto.Application.Features.Recetas;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Abasto.Api.Controllers;

[ApiController]
[Route("api/prescriptions")]
public class RecetasController(ISender mediador) : ControllerBase
{
    public const string LimiteLecturas = "recetas";

    /// <summary>
    /// Lee los medicamentos de la foto de una receta y devuelve una lista para revisar. No exige cuenta.
    /// La imagen se procesa en memoria y no se guarda, ni el texto leído.
    /// </summary>
    [HttpPost("read")]
    [AllowAnonymous]
    [EnableRateLimiting(LimiteLecturas)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(FormatoImagen.TamanoMaximo + 64 * 1024)]
    // Sin esto, un archivo de más de 64 KB se copiaría a un temporal en disco mientras dura la petición
    [RequestFormLimits(MultipartBodyLengthLimit = FormatoImagen.TamanoMaximo + 64 * 1024,
        MemoryBufferThreshold = FormatoImagen.TamanoMaximo + 64 * 1024)]
    [ProducesResponseType<LecturaRecetaDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> Leer(IFormFile? imagen, CancellationToken ct)
    {
        if (imagen is null || imagen.Length == 0)
        {
            ModelState.AddModelError("imagen", "Elige la foto de la receta.");
            return ValidationProblem(ModelState);
        }
        if (imagen.Length > FormatoImagen.TamanoMaximo)
        {
            ModelState.AddModelError("imagen", "La foto pesa más de 8 MB.");
            return ValidationProblem(ModelState);
        }

        using var memoria = new MemoryStream((int)imagen.Length);
        await imagen.CopyToAsync(memoria, ct);
        return Ok(await mediador.Send(new LeerRecetaCommand(memoria.ToArray()), ct));
    }
}
