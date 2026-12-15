using Abasto.Api.Authorization;
using Abasto.Application.Features.Notificaciones;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Avisos para quien usa el panel.</summary>
[ApiController]
[Route("api/panel/notifications")]
[Authorize(Policy = Politicas.PersonalPanel)]
public class NotificacionesController(ISender mediador) : ControllerBase
{
    /// <summary>Las más recientes y cuántas quedan sin leer.</summary>
    [HttpGet]
    [ProducesResponseType<NotificacionesDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarNotificacionesQuery(), ct));

    /// <summary>Marca como leídas las indicadas, o todas si no se indica ninguna.</summary>
    [HttpPost("read")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> MarcarLeidas(
        [FromBody] MarcarNotificacionesLeidasRequest s, CancellationToken ct)
    {
        await mediador.Send(new MarcarNotificacionesLeidasCommand(s.Ids), ct);
        return NoContent();
    }
}
