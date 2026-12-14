using Abasto.Api.Authorization;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.Distribuciones;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Envíos del almacén a las farmacias. Cada rol ve los de su alcance.</summary>
[ApiController]
[Route("api/panel/distributions")]
[Authorize(Policy = Politicas.PersonalPanel)]
public class DistribucionesController(ISender mediador) : ControllerBase
{
    /// <summary>Distribuciones, de la más reciente a la más antigua.</summary>
    [HttpGet]
    [ProducesResponseType<PaginaDto<DistribucionResumenDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(
        CancellationToken ct, [FromQuery] string? estado = null, [FromQuery] int pagina = 1,
        [FromQuery] int tamanoPagina = 20)
    {
        if (!FiltroEnum.Leer<EstadoDistribucion>(estado, out var filtro))
        {
            ModelState.AddModelError("estado", "Ese estado no existe.");
            return ValidationProblem(ModelState);
        }
        return Ok(await mediador.Send(new ListarDistribucionesQuery(filtro, pagina, tamanoPagina), ct));
    }

    /// <summary>Detalle con los lotes enviados y lo recibido de cada uno.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<DistribucionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Obtener(Guid id, CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerDistribucionQuery(id), ct));

    /// <summary>Registra un envío y lo descuenta del almacén.</summary>
    [HttpPost]
    [Authorize(Policy = Politicas.PersonalAlmacen)]
    [ProducesResponseType<DistribucionDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Registrar([FromBody] RegistrarDistribucionRequest s, CancellationToken ct)
    {
        var id = await mediador.Send(new RegistrarDistribucionCommand(s), ct);
        return CreatedAtAction(nameof(Obtener), new { id }, await mediador.Send(new ObtenerDistribucionQuery(id), ct));
    }

    /// <summary>La farmacia confirma lo recibido y lo suma a su inventario.</summary>
    [HttpPost("{id:guid}/confirm")]
    [Authorize(Policy = Politicas.PersonalFarmacia)]
    [ProducesResponseType<DistribucionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Confirmar(
        Guid id, [FromBody] ConfirmarRecepcionRequest s, CancellationToken ct)
    {
        await mediador.Send(new ConfirmarRecepcionCommand(id, s), ct);
        return Ok(await mediador.Send(new ObtenerDistribucionQuery(id), ct));
    }

    /// <summary>El almacén cancela un envío en camino y recupera la existencia.</summary>
    [HttpPost("{id:guid}/cancel")]
    [Authorize(Policy = Politicas.PersonalAlmacen)]
    [ProducesResponseType<DistribucionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Cancelar(
        Guid id, [FromBody] CancelarDistribucionRequest s, CancellationToken ct)
    {
        await mediador.Send(new CancelarDistribucionCommand(id, s.Motivo), ct);
        return Ok(await mediador.Send(new ObtenerDistribucionQuery(id), ct));
    }
}
