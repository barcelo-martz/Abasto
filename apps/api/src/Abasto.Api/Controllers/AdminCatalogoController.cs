using Abasto.Api.Authorization;
using Abasto.Application.Features.CatalogoAdmin;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Mantenimiento del catálogo de medicamentos e insumos.</summary>
[ApiController]
[Route("api/admin/products")]
[Authorize(Policy = Politicas.Administrador)]
public class AdminCatalogoController(ISender mediador) : ControllerBase
{
    /// <summary>Todos los productos, también los desactivados.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ProductoAdminDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarProductosAdminQuery(), ct));

    /// <summary>Categorías y principios activos que ya existen.</summary>
    [HttpGet("options")]
    [ProducesResponseType<OpcionesCatalogoDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Opciones(CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerOpcionesCatalogoQuery(), ct));

    [HttpGet("{productoId:guid}")]
    [ProducesResponseType<ProductoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Obtener(Guid productoId, CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerProductoAdminQuery(productoId), ct));

    [HttpPost]
    [ProducesResponseType<ProductoAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Crear([FromBody] GuardarProductoRequest s, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await mediador.Send(new GuardarProductoCommand(null, s), ct));

    [HttpPut("{productoId:guid}")]
    [ProducesResponseType<ProductoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Actualizar(
        Guid productoId, [FromBody] GuardarProductoRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new GuardarProductoCommand(productoId, s), ct));

    /// <summary>Retira el producto del catálogo público o lo devuelve.</summary>
    [HttpPut("{productoId:guid}/status")]
    [ProducesResponseType<ProductoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CambiarEstado(
        Guid productoId, [FromBody] CambiarEstadoProductoRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new CambiarEstadoProductoCommand(productoId, s.Activo), ct));
}
