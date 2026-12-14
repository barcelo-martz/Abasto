using Abasto.Api.Authorization;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Existencias de un almacén. Las ven el administrador y su personal; solo su personal las modifica.</summary>
[ApiController]
[Route("api/panel/warehouse/{almacenId:guid}/inventory")]
[Authorize(Policy = Politicas.PersonalPanel)]
public class ExistenciasAlmacenController(ISender mediador) : ControllerBase
{
    /// <summary>Inventario completo con la cantidad, el monto total y los lotes de cada producto.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<RenglonInventarioDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Listar(Guid almacenId, CancellationToken ct) =>
        Ok(await mediador.Send(new ListarExistenciasQuery(Unidad.Almacen(almacenId)), ct));

    /// <summary>Historial de movimientos, del más reciente al más antiguo.</summary>
    [HttpGet("movements")]
    [ProducesResponseType<PaginaDto<MovimientoDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Movimientos(
        Guid almacenId, CancellationToken ct, [FromQuery] Guid? inventarioId = null,
        [FromQuery] string? tipo = null, [FromQuery] int pagina = 1, [FromQuery] int tamanoPagina = 20)
    {
        if (!FiltroEnum.Leer<TipoMovimiento>(tipo, out var filtro))
        {
            ModelState.AddModelError("tipo", "Ese tipo de movimiento no existe.");
            return ValidationProblem(ModelState);
        }
        return Ok(await mediador.Send(new ListarMovimientosQuery(
            Unidad.Almacen(almacenId), inventarioId, filtro, pagina, tamanoPagina), ct));
    }

    /// <summary>Registra una entrada con su monto total, un ajuste o una baja.</summary>
    [HttpPost("movements")]
    [Authorize(Policy = Politicas.PersonalAlmacen)]
    [ProducesResponseType<RenglonInventarioDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RegistrarMovimiento(
        Guid almacenId, [FromBody] RegistrarMovimientoRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new RegistrarMovimientoCommand(Unidad.Almacen(almacenId), s), ct));

    /// <summary>Aplica un conteo físico y devuelve los productos revisados.</summary>
    [HttpPost("counts")]
    [Authorize(Policy = Politicas.PersonalAlmacen)]
    [ProducesResponseType<IReadOnlyList<RenglonInventarioDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ConfirmarConteo(
        Guid almacenId, [FromBody] ConfirmarConteoRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new ConfirmarConteoCommand(Unidad.Almacen(almacenId), s), ct));

    /// <summary>Cambia el lugar donde se guarda un producto.</summary>
    [HttpPut("{inventarioId:guid}/location")]
    [Authorize(Policy = Politicas.PersonalAlmacen)]
    [ProducesResponseType<RenglonInventarioDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ActualizarUbicacion(
        Guid almacenId, Guid inventarioId, [FromBody] ActualizarUbicacionRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new ActualizarUbicacionCommand(
            Unidad.Almacen(almacenId), inventarioId, s.Ubicacion), ct));
}
