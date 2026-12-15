using Abasto.Api.Authorization;
using Abasto.Application.Features.Traslados;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Traslados entre farmacias de un municipio: la farmacia los pide y el supervisor los resuelve.</summary>
[ApiController]
[Route("api/panel/transfers")]
[Authorize(Policy = Politicas.PersonalPanel)]
public class TrasladosController(ISender mediador) : ControllerBase
{
    /// <summary>Traslados del alcance de quien consulta; primero los que esperan algo.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<TrasladoDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(CancellationToken ct, [FromQuery] string? estado = null)
    {
        if (!FiltroEnum.Leer<EstadoTraslado>(estado, out var filtro))
        {
            ModelState.AddModelError("estado", "Ese estado no existe.");
            return ValidationProblem(ModelState);
        }
        return Ok(await mediador.Send(new ListarTrasladosQuery(filtro), ct));
    }

    /// <summary>Farmacias del municipio que tienen el producto, para elegir a cuál pedirlo.</summary>
    [HttpGet("sources")]
    [Authorize(Policy = Politicas.PersonalFarmacia)]
    [ProducesResponseType<IReadOnlyList<OrigenTrasladoDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Origenes([FromQuery] Guid productoId, CancellationToken ct) =>
        Ok(await mediador.Send(new OrigenesTrasladoQuery(productoId), ct));

    [HttpGet("{id:guid}")]
    [ProducesResponseType<TrasladoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Obtener(Guid id, CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerTrasladoQuery(id), ct));

    /// <summary>La farmacia pide un producto a otra de su municipio.</summary>
    [HttpPost]
    [Authorize(Policy = Politicas.PersonalFarmacia)]
    [ProducesResponseType<TrasladoDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Solicitar([FromBody] SolicitarTrasladoRequest s, CancellationToken ct)
    {
        var id = await mediador.Send(new SolicitarTrasladoCommand(s), ct);
        return CreatedAtAction(nameof(Obtener), new { id }, await mediador.Send(new ObtenerTrasladoQuery(id), ct));
    }

    /// <summary>La farmacia retira su solicitud mientras espera respuesta.</summary>
    [HttpPost("{id:guid}/cancel")]
    [Authorize(Policy = Politicas.PersonalFarmacia)]
    [ProducesResponseType<TrasladoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Cancelar(Guid id, CancellationToken ct)
    {
        await mediador.Send(new CancelarTrasladoCommand(id), ct);
        return Ok(await mediador.Send(new ObtenerTrasladoQuery(id), ct));
    }

    /// <summary>El supervisor autoriza el traslado y se descuenta de la farmacia de origen.</summary>
    [HttpPost("{id:guid}/approve")]
    [Authorize(Policy = Politicas.SupervisorMunicipal)]
    [ProducesResponseType<TrasladoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Aprobar(Guid id, [FromBody] AprobarTrasladoRequest s, CancellationToken ct)
    {
        await mediador.Send(new AprobarTrasladoCommand(id, s), ct);
        return Ok(await mediador.Send(new ObtenerTrasladoQuery(id), ct));
    }

    /// <summary>El supervisor rechaza la solicitud y explica por qué.</summary>
    [HttpPost("{id:guid}/reject")]
    [Authorize(Policy = Politicas.SupervisorMunicipal)]
    [ProducesResponseType<TrasladoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Rechazar(Guid id, [FromBody] RechazarTrasladoRequest s, CancellationToken ct)
    {
        await mediador.Send(new RechazarTrasladoCommand(id, s.Comentario), ct);
        return Ok(await mediador.Send(new ObtenerTrasladoQuery(id), ct));
    }

    /// <summary>La farmacia solicitante confirma que llegó y se suma a su inventario.</summary>
    [HttpPost("{id:guid}/receive")]
    [Authorize(Policy = Politicas.PersonalFarmacia)]
    [ProducesResponseType<TrasladoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Recibir(Guid id, CancellationToken ct)
    {
        await mediador.Send(new RecibirTrasladoCommand(id), ct);
        return Ok(await mediador.Send(new ObtenerTrasladoQuery(id), ct));
    }
}
