using Abasto.Api.Authorization;
using Abasto.Application.Features.Supervision;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

[ApiController]
[Route("api/panel/municipal-stock")]
[Authorize(Policy = Politicas.SupervisorMunicipal)]
public class StockMunicipalController(ISender mediador) : ControllerBase
{
    /// <summary>Existencias de las farmacias del municipio del supervisor.</summary>
    [HttpGet]
    [ProducesResponseType<StockMunicipalDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Obtener(CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerStockMunicipalQuery(), ct));

    /// <summary>Mínimo y máximo de un producto en una farmacia del municipio.</summary>
    [HttpPut("{farmaciaId:guid}/products/{productoId:guid}/limits")]
    [ProducesResponseType<ExistenciaMunicipalDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> AjustarLimites(
        Guid farmaciaId, Guid productoId, AjustarLimitesRequest datos, CancellationToken ct) =>
        Ok(await mediador.Send(new AjustarLimitesCommand(farmaciaId, productoId, datos), ct));
}
