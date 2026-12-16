using Abasto.Api.Authorization;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.Contacto;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Abasto.Api.Controllers;

[ApiController]
public class ContactoController(ISender mediador) : ControllerBase
{
    public const string LimiteEnvios = "contacto";

    /// <summary>Mensaje desde «Contáctenos». No exige cuenta; cada dirección puede enviar pocos seguidos.</summary>
    [HttpPost("api/contact")]
    [AllowAnonymous]
    [EnableRateLimiting(LimiteEnvios)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Enviar([FromBody] EnviarMensajeContactoRequest s, CancellationToken ct)
    {
        await mediador.Send(new EnviarMensajeContactoCommand(s), ct);
        return NoContent();
    }

    /// <summary>Bandeja del administrador, del más reciente al más antiguo.</summary>
    [HttpGet("api/admin/messages")]
    [Authorize(Policy = Politicas.Administrador)]
    [ProducesResponseType<PaginaDto<MensajeContactoDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(
        CancellationToken ct, [FromQuery] string? estado = null, [FromQuery] int pagina = 1,
        [FromQuery] int tamanoPagina = 20)
    {
        if (!FiltroEnum.Leer<EstadoMensajeContacto>(estado, out var filtro))
        {
            ModelState.AddModelError("estado", "Ese estado no existe.");
            return ValidationProblem(ModelState);
        }
        return Ok(await mediador.Send(new ListarMensajesContactoQuery(filtro, pagina, tamanoPagina), ct));
    }

    /// <summary>Marca un mensaje como leído, respondido o archivado.</summary>
    [HttpPut("api/admin/messages/{id:guid}/status")]
    [Authorize(Policy = Politicas.Administrador)]
    [ProducesResponseType<MensajeContactoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CambiarEstado(
        Guid id, [FromBody] CambiarEstadoMensajeRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new CambiarEstadoMensajeCommand(id, s), ct));
}
