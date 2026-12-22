using Abasto.Api.Authorization;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Existencias de una farmacia. Cada rol ve las de su alcance; solo la propia farmacia las modifica.</summary>
[ApiController]
[Route("api/panel/pharmacy/{farmaciaId:guid}/inventory")]
[Authorize(Policy = Politicas.PersonalPanel)]
public class ExistenciasController(ISender mediador) : ControllerBase
{
    /// <summary>Inventario completo con sus lotes.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<RenglonInventarioDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Listar(Guid farmaciaId, CancellationToken ct) =>
        Ok(await mediador.Send(new ListarExistenciasQuery(Unidad.Farmacia(farmaciaId)), ct));

    /// <summary>Historial de movimientos, del más reciente al más antiguo.</summary>
    [HttpGet("movements")]
    [ProducesResponseType<PaginaDto<MovimientoDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Movimientos(
        Guid farmaciaId, CancellationToken ct, [FromQuery] Guid? inventarioId = null,
        [FromQuery] string? tipo = null, [FromQuery] int pagina = 1, [FromQuery] int tamanoPagina = 20)
    {
        if (!FiltroEnum.Leer<TipoMovimiento>(tipo, out var filtro))
        {
            ModelState.AddModelError("tipo", "Ese tipo de movimiento no existe.");
            return ValidationProblem(ModelState);
        }
        return Ok(await mediador.Send(new ListarMovimientosQuery(
            Unidad.Farmacia(farmaciaId), inventarioId, filtro, pagina, tamanoPagina), ct));
    }

    /// <summary>Unidades dispensadas por día en la última semana.</summary>
    [HttpGet("weekly-dispensing")]
    [ProducesResponseType<IReadOnlyList<DispensacionDiaDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> DispensacionSemanal(Guid farmaciaId, CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerDispensacionSemanalQuery(farmaciaId), ct));

    /// <summary>Registra una entrada, salida, ajuste o baja sobre un lote.</summary>
    [HttpPost("movements")]
    [Authorize(Policy = Politicas.PersonalFarmacia)]
    [ProducesResponseType<RenglonInventarioDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RegistrarMovimiento(
        Guid farmaciaId, [FromBody] RegistrarMovimientoRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new RegistrarMovimientoCommand(Unidad.Farmacia(farmaciaId), s), ct));

    /// <summary>Aplica un conteo físico y devuelve los productos revisados.</summary>
    [HttpPost("counts")]
    [Authorize(Policy = Politicas.PersonalFarmacia)]
    [ProducesResponseType<IReadOnlyList<RenglonInventarioDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ConfirmarConteo(
        Guid farmaciaId, [FromBody] ConfirmarConteoRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new ConfirmarConteoCommand(Unidad.Farmacia(farmaciaId), s), ct));

    /// <summary>Cambia el lugar donde se guarda un producto.</summary>
    [HttpPut("{inventarioId:guid}/location")]
    [Authorize(Policy = Politicas.PersonalFarmacia)]
    [ProducesResponseType<RenglonInventarioDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ActualizarUbicacion(
        Guid farmaciaId, Guid inventarioId, [FromBody] ActualizarUbicacionRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new ActualizarUbicacionCommand(
            Unidad.Farmacia(farmaciaId), inventarioId, s.Ubicacion), ct));
    /// <summary>Últimas cargas de existencias desde archivo, con sus filas rechazadas.</summary>
    [HttpGet("imports")]
    [ProducesResponseType<IReadOnlyList<ImportacionDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Importaciones(Guid farmaciaId, CancellationToken ct) =>
        Ok(await mediador.Send(new ListarImportacionesQuery(Unidad.Farmacia(farmaciaId)), ct));

    /// <summary>
    /// Carga existencias desde un CSV o un libro de Excel. Con aplicar=false solo revisa el archivo y
    /// devuelve lo que cambiaría; con aplicar=true aplica las filas válidas.
    /// </summary>
    [HttpPost("imports")]
    [Authorize(Policy = Politicas.PersonalFarmacia)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(ArchivoImportacion.TamanoMaximo + 64 * 1024)]
    [ProducesResponseType<ResultadoImportacionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public Task<IActionResult> Importar(
        Guid farmaciaId, IFormFile? archivo, CancellationToken ct, [FromQuery] bool aplicar = false) =>
        ArchivoImportacion.Procesar(this, mediador, Unidad.Farmacia(farmaciaId), archivo, aplicar, ct);
}
