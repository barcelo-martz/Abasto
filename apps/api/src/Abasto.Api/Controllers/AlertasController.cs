using Abasto.Api.Authorization;
using Abasto.Application.Features.Alertas;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

[ApiController]
[Route("api/panel/alerts")]
[Authorize(Policy = Politicas.SupervisorMunicipal)]
public class AlertasController(ISender mediador) : ControllerBase
{
    /// <summary>Medicamentos agotados o en el mínimo en las farmacias del municipio; primero lo que no se ha visto.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<AlertaDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Listar(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarAlertasQuery(), ct));

    /// <summary>Marca alertas como vistas.</summary>
    [HttpPost("seen")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> MarcarVistas(MarcarAlertasVistasRequest datos, CancellationToken ct)
    {
        await mediador.Send(new MarcarAlertasVistasCommand(datos.Ids), ct);
        return NoContent();
    }
}
