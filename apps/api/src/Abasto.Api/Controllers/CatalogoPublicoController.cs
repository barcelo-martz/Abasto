using Abasto.Api.Authorization;
using System.ComponentModel.DataAnnotations;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

[ApiController]
[Route("api/catalog")]
public sealed class CatalogoPublicoController(ISender mediador) : ControllerBase
{
    /// <summary>Busca productos activos y devuelve los resultados de forma paginada.</summary>
    [HttpGet("products")]
    [AllowAnonymous]
    [EndpointSummary("Buscar productos")]
    [EndpointDescription("Busca por código, nombre, nombre comercial, concentración o principio activo; permite filtrar por tipo de producto.")]
    [ProducesResponseType<PaginaProductosDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PaginaProductosDto>> BuscarProductos(
        [FromQuery(Name = "q")] string? consulta,
        [FromQuery] TipoProducto? tipo,
        [FromQuery, Range(1, int.MaxValue)] int pagina = 1,
        [FromQuery, Range(1, 100)] int tamanoPagina = 20,
        CancellationToken ct = default) =>
        Ok(await mediador.Send(new BuscarProductosQuery(consulta, pagina, tamanoPagina, tipo), ct));

    /// <summary>Lista farmacias con filtros territoriales y paginación.</summary>
    [HttpGet("pharmacies")]
    [AllowAnonymous]
    [EndpointSummary("Buscar farmacias")]
    [EndpointDescription("Lista farmacias por nombre, dirección, provincia, municipio, propiedad y estado.")]
    [ProducesResponseType<PaginaDto<FarmaciaDirectorioDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PaginaDto<FarmaciaDirectorioDto>>> BuscarFarmacias(
        [FromQuery(Name = "q")] string? consulta,
        [FromQuery] Guid? provinciaId,
        [FromQuery] Guid? municipioId,
        [FromQuery] TipoPropiedadFarmacia? tipoPropiedad,
        [FromQuery] EstadoUnidad? estado,
        [FromQuery] bool abiertaAhora = false,
        [FromQuery, Range(1, int.MaxValue)] int pagina = 1,
        [FromQuery, Range(1, 100)] int tamanoPagina = 20,
        CancellationToken ct = default) =>
        Ok(await mediador.Send(new BuscarFarmaciasQuery(
            consulta, provinciaId, municipioId, tipoPropiedad, estado, abiertaAhora, pagina, tamanoPagina), ct));

    /// <summary>Obtiene la ficha de catálogo, guía y alternativas validadas de un producto.</summary>
    [HttpGet("products/{productoId:guid}")]
    [AllowAnonymous]
    [EndpointSummary("Obtener ficha de producto")]
    [EndpointDescription("Devuelve datos del producto, principios activos, guía informativa y alternativas validadas.")]
    [ProducesResponseType<ProductoDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProductoDetalleDto>> ObtenerProducto(Guid productoId, CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerProductoQuery(productoId), ct));

    /// <summary>Qué farmacias tienen más medicamentos de una lista.</summary>
    [HttpPost("list-availability")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [EndpointSummary("Consultar la disponibilidad de una lista")]
    [EndpointDescription("Ordena las farmacias en servicio según cuántos medicamentos de la lista tienen, o por cercanía si se da la ubicación.")]
    [ProducesResponseType<CoberturaListaDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<CoberturaListaDto>> CoberturaLista(
        [FromBody] CoberturaListaRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new CoberturaListaQuery(s), ct));

    /// <summary>Las menos farmacias que tienen la lista, en el orden del camino más corto.</summary>
    [HttpPost("route-plan")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [EndpointSummary("Planificar un recorrido")]
    [EndpointDescription("Elige las menos farmacias en servicio que juntas tienen todo lo posible de la lista y las ordena para recorrerlas con el menor camino a pie por las calles (o en línea recta si el motor de rutas no responde), desde la ubicación si se da.")]
    [ProducesResponseType<RecorridoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<RecorridoDto>> PlanificarRecorrido(
        [FromBody] RecorridoRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new PlanificarRecorridoQuery(s), ct));

    /// <summary>Los medicamentos más consultados últimamente, para empezar la búsqueda.</summary>
    [HttpGet("products/popular")]
    [AllowAnonymous]
    [EndpointSummary("Medicamentos más buscados")]
    [EndpointDescription("Devuelve los más consultados en los últimos 30 días; si hay pocas consultas, completa con los que están en más farmacias.")]
    [ProducesResponseType<IReadOnlyList<ProductoResumenDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ProductoResumenDto>>> ProductosPopulares(
        [FromQuery, Range(1, 24)] int limite = 8, CancellationToken ct = default) =>
        Ok(await mediador.Send(new ProductosPopularesQuery(limite), ct));

    /// <summary>Alternativas con el mismo principio activo que hay en alguna farmacia del ámbito.</summary>
    [HttpGet("products/{productoId:guid}/alternatives")]
    [AllowAnonymous]
    [EndpointSummary("Consultar alternativas disponibles")]
    [EndpointDescription("Devuelve productos con el mismo principio activo, o validados como sustitutos, que hay en alguna farmacia, y si el producto consultado está agotado en el ámbito.")]
    [ProducesResponseType<AlternativasDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AlternativasDto>> BuscarAlternativas(
        Guid productoId, [FromQuery] Guid? municipioId, CancellationToken ct) =>
        Ok(await mediador.Send(new BuscarAlternativasQuery(productoId, municipioId), ct));

    /// <summary>Busca disponibilidad por farmacia y distancia, con filtros territoriales y paginación.</summary>
    [HttpGet("products/{productoId:guid}/availability")]
    [AllowAnonymous]
    [EndpointSummary("Consultar disponibilidad por farmacia")]
    [EndpointDescription("Devuelve existencias por farmacia, coordenadas y distancia opcional desde un punto.")]
    [ProducesResponseType<PaginaDto<DisponibilidadFarmaciaDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PaginaDto<DisponibilidadFarmaciaDto>>> BuscarDisponibilidad(
        Guid productoId,
        [FromQuery] Guid? municipioId,
        [FromQuery] double? latitud,
        [FromQuery] double? longitud,
        [FromQuery] double? radioKm,
        [FromQuery] bool soloStockVerificado = false,
        [FromQuery] bool abiertaAhora = false,
        [FromQuery] TipoPropiedadFarmacia? tipoPropiedad = null,
        [FromQuery, Range(1, int.MaxValue)] int pagina = 1,
        [FromQuery, Range(1, 100)] int tamanoPagina = 20,
        [FromQuery] bool soloConExistencia = false,
        CancellationToken ct = default) =>
        Ok(await mediador.Send(new BuscarDisponibilidadQuery(
            productoId, municipioId, latitud, longitud, radioKm, soloStockVerificado,
            abiertaAhora, tipoPropiedad, pagina, tamanoPagina, soloConExistencia), ct));

    /// <summary>Obtiene información pública y horarios de una farmacia.</summary>
    [HttpGet("pharmacies/{farmaciaId:guid}")]
    [AllowAnonymous]
    [EndpointSummary("Obtener ficha de farmacia")]
    [EndpointDescription("Devuelve la dirección, ubicación, territorio y horarios de una farmacia.")]
    [ProducesResponseType<FarmaciaDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<FarmaciaDetalleDto>> ObtenerFarmacia(Guid farmaciaId, CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerFarmaciaQuery(farmaciaId), ct));

    /// <summary>Productos que tiene una farmacia y se pueden entregar ahora.</summary>
    [HttpGet("pharmacies/{farmaciaId:guid}/products")]
    [AllowAnonymous]
    [EndpointSummary("Listar productos de una farmacia")]
    [EndpointDescription("Devuelve lo que la farmacia puede entregar ahora, sin lo agotado ni lo vencido, con su estado y la confianza del dato.")]
    [ProducesResponseType<IReadOnlyList<ProductoFarmaciaDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<ProductoFarmaciaDto>>> ListarProductosFarmacia(
        Guid farmaciaId, CancellationToken ct) =>
        Ok(await mediador.Send(new ListarProductosFarmaciaQuery(farmaciaId), ct));
}
