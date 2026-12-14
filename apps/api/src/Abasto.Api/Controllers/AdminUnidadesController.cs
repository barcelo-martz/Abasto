using Abasto.Api.Authorization;
using Abasto.Application.Features.Unidades;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Mantenimiento de farmacias y almacenes.</summary>
[ApiController]
[Route("api/admin")]
[Authorize(Policy = Politicas.Administrador)]
public class AdminUnidadesController(ISender mediador) : ControllerBase
{
    /// <summary>Todas las farmacias, también las inactivas.</summary>
    [HttpGet("pharmacies")]
    [ProducesResponseType<IReadOnlyList<FarmaciaAdminDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ListarFarmacias(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarFarmaciasAdminQuery(), ct));

    [HttpGet("pharmacies/{farmaciaId:guid}")]
    [ProducesResponseType<FarmaciaAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerFarmacia(Guid farmaciaId, CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerFarmaciaAdminQuery(farmaciaId), ct));

    [HttpPost("pharmacies")]
    [ProducesResponseType<FarmaciaAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CrearFarmacia([FromBody] GuardarFarmaciaRequest s, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await mediador.Send(new GuardarFarmaciaCommand(null, s), ct));

    [HttpPut("pharmacies/{farmaciaId:guid}")]
    [ProducesResponseType<FarmaciaAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ActualizarFarmacia(
        Guid farmaciaId, [FromBody] GuardarFarmaciaRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new GuardarFarmaciaCommand(farmaciaId, s), ct));

    /// <summary>Todos los almacenes, también los inactivos.</summary>
    [HttpGet("warehouses")]
    [ProducesResponseType<IReadOnlyList<AlmacenAdminDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ListarAlmacenes(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarAlmacenesAdminQuery(), ct));

    [HttpGet("warehouses/{almacenId:guid}")]
    [ProducesResponseType<AlmacenAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerAlmacen(Guid almacenId, CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerAlmacenAdminQuery(almacenId), ct));

    [HttpPost("warehouses")]
    [ProducesResponseType<AlmacenAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CrearAlmacen([FromBody] GuardarAlmacenRequest s, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await mediador.Send(new GuardarAlmacenCommand(null, s), ct));

    [HttpPut("warehouses/{almacenId:guid}")]
    [ProducesResponseType<AlmacenAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ActualizarAlmacen(
        Guid almacenId, [FromBody] GuardarAlmacenRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new GuardarAlmacenCommand(almacenId, s), ct));
}
