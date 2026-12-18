using Abasto.Api.Authorization;
using Abasto.Application.Features.Parametros;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Parámetros del sistema que el administrador puede ajustar sin cambiar el código.</summary>
[ApiController]
[Route("api/admin/settings")]
[Authorize(Policy = Politicas.Administrador)]
public class AdminParametrosController(ISender mediador) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ParametroDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarParametrosQuery(), ct));

    /// <summary>Cambia los parámetros indicados y devuelve todos con sus valores nuevos.</summary>
    [HttpPut]
    [ProducesResponseType<IReadOnlyList<ParametroDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Guardar([FromBody] GuardarParametrosRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new GuardarParametrosCommand(s.Valores), ct));
}
