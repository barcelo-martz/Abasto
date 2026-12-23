using Abasto.Api.Authorization;
using Abasto.Application.Features.Admin;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.Cuenta;
using Abasto.Application.Features.Notificaciones;
using Abasto.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

/// <summary>Cuentas de ciudadanos: el administrador las modera y cada ciudadano edita su perfil.</summary>
[ApiController]
public class CiudadanosController(ISender mediador) : ControllerBase
{
    /// <summary>Cuentas de ciudadanos, de la más reciente a la más antigua.</summary>
    [HttpGet("api/admin/citizens")]
    [Authorize(Policy = Politicas.Administrador)]
    [ProducesResponseType<PaginaDto<CiudadanoAdminDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(
        CancellationToken ct, [FromQuery] string? consulta = null, [FromQuery] string? estado = null,
        [FromQuery] int pagina = 1, [FromQuery] int tamanoPagina = 20)
    {
        if (!FiltroEnum.Leer<EstadoUsuario>(estado, out var filtro))
        {
            ModelState.AddModelError("estado", "Ese estado no existe.");
            return ValidationProblem(ModelState);
        }
        return Ok(await mediador.Send(new ListarCiudadanosQuery(consulta, filtro, pagina, tamanoPagina), ct));
    }

    /// <summary>Bloquea, desbloquea, desactiva o reactiva una cuenta de ciudadano.</summary>
    [HttpPut("api/admin/citizens/{id:guid}/status")]
    [Authorize(Policy = Politicas.Administrador)]
    [ProducesResponseType<CiudadanoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CambiarEstado(
        Guid id, [FromBody] CambiarEstadoCiudadanoRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new CambiarEstadoCiudadanoCommand(id, s), ct));

    /// <summary>Los datos de la cuenta del ciudadano con la sesión abierta.</summary>
    [HttpGet("api/account/profile")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType<PerfilDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Perfil(CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerPerfilQuery(), ct));

    /// <summary>El ciudadano corrige sus datos. El correo no se cambia aquí.</summary>
    [HttpPut("api/account/profile")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType<PerfilDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ActualizarPerfil([FromBody] ActualizarPerfilRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new ActualizarPerfilCommand(s), ct));

    /// <summary>Medicamentos y farmacias que el ciudadano guardó.</summary>
    [HttpGet("api/account/favorites")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType<FavoritosDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Favoritos(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarFavoritosQuery(), ct));

    [HttpPut("api/account/favorites/products/{id:guid}")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<IActionResult> GuardarMedicamento(Guid id, CancellationToken ct) =>
        Cambiar(TipoFavorito.Producto, id, true, ct);

    [HttpDelete("api/account/favorites/products/{id:guid}")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> QuitarMedicamento(Guid id, CancellationToken ct) =>
        Cambiar(TipoFavorito.Producto, id, false, ct);

    [HttpPut("api/account/favorites/pharmacies/{id:guid}")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<IActionResult> GuardarFarmacia(Guid id, CancellationToken ct) =>
        Cambiar(TipoFavorito.Farmacia, id, true, ct);

    [HttpDelete("api/account/favorites/pharmacies/{id:guid}")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> QuitarFarmacia(Guid id, CancellationToken ct) =>
        Cambiar(TipoFavorito.Farmacia, id, false, ct);

    /// <summary>Las listas de medicamentos que guardó el ciudadano.</summary>
    [HttpGet("api/account/lists")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType<IReadOnlyList<ListaGuardadaDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Listas(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarListasQuery(), ct));

    [HttpPost("api/account/lists")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType<ListaGuardadaDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CrearLista([FromBody] GuardarListaRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new GuardarListaCommand(null, s), ct));

    [HttpPut("api/account/lists/{id:guid}")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType<ListaGuardadaDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ActualizarLista(Guid id, [FromBody] GuardarListaRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new GuardarListaCommand(id, s), ct));

    [HttpDelete("api/account/lists/{id:guid}")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> BorrarLista(Guid id, CancellationToken ct)
    {
        await mediador.Send(new BorrarListaCommand(id), ct);
        return NoContent();
    }

    /// <summary>Los «avísame cuando llegue» del ciudadano: los que esperan y los cumplidos del último mes.</summary>
    [HttpGet("api/account/arrival-alerts")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType<IReadOnlyList<AvisoLlegadaDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> AvisosLlegada(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarAvisosLlegadaQuery(), ct));

    /// <summary>Pide un aviso para cuando llegue un medicamento que ahora no hay. Repetirlo devuelve el mismo.</summary>
    [HttpPost("api/account/arrival-alerts")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType<AvisoLlegadaDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> CrearAvisoLlegada([FromBody] CrearAvisoLlegadaRequest s, CancellationToken ct) =>
        Ok(await mediador.Send(new CrearAvisoLlegadaCommand(s), ct));

    [HttpDelete("api/account/arrival-alerts/{id:guid}")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CancelarAvisoLlegada(Guid id, CancellationToken ct)
    {
        await mediador.Send(new CancelarAvisoLlegadaCommand(id), ct);
        return NoContent();
    }

    /// <summary>Las notificaciones del ciudadano, como la llegada de un medicamento que esperaba.</summary>
    [HttpGet("api/account/notifications")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType<NotificacionesDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Notificaciones(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarNotificacionesQuery(), ct));

    /// <summary>Marca como leídas las indicadas, o todas si no se indica ninguna.</summary>
    [HttpPost("api/account/notifications/read")]
    [Authorize(Policy = Politicas.Ciudadano)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> MarcarNotificacionesLeidas(
        [FromBody] MarcarNotificacionesLeidasRequest s, CancellationToken ct)
    {
        await mediador.Send(new MarcarNotificacionesLeidasCommand(s.Ids), ct);
        return NoContent();
    }

    private async Task<IActionResult> Cambiar(TipoFavorito tipo, Guid id, bool guardar, CancellationToken ct)
    {
        await mediador.Send(new CambiarFavoritoCommand(tipo, id, guardar), ct);
        return NoContent();
    }
}
