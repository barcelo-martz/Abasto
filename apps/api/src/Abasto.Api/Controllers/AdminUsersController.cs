using Abasto.Api.Authorization;
using Abasto.Application.Features.Accounts;
using Abasto.Application.Features.Admin;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abasto.Api.Controllers;

[ApiController]
[Route("api/admin/users")]
[Authorize(Policy = Politicas.Administrador)]
public class AdminController(ISender mediador) : ControllerBase
{
    [HttpGet("/api/admin/dashboard")]
    [ProducesResponseType<DashboardAdminDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Dashboard(CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerDashboardAdminQuery(), ct));

    [HttpGet]
    [ProducesResponseType<IReadOnlyList<UsuarioAdminDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ListarUsuarios(CancellationToken ct) =>
        Ok(await mediador.Send(new ListarUsuariosPanelQuery(), ct));

    [HttpGet("options")]
    [ProducesResponseType<OpcionesUsuarioAdminDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> OpcionesUsuarios(CancellationToken ct) =>
        Ok(await mediador.Send(new ObtenerOpcionesUsuarioAdminQuery(), ct));

    [HttpGet("{usuarioId:guid}")]
    [ProducesResponseType<UsuarioAdminDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ObtenerUsuario(Guid usuarioId, CancellationToken ct)
    {
        var usuario = await mediador.Send(new ObtenerUsuarioPanelQuery(usuarioId), ct);
        return usuario is null ? NotFound() : Ok(usuario);
    }

    [HttpPost]
    [ProducesResponseType<UsuarioAdminDto>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Crear([FromBody] CrearUsuarioPanelRequest s, CancellationToken ct)
    {
        var usuario = await mediador.Send(new CrearUsuarioPanelCommand(
            s.Correo, s.ContrasenaTemporal, s.Nombres, s.Apellidos,
            s.Rol, s.FarmaciaId, s.AlmacenId, s.MunicipioId,
            s.Telefono, s.CarnetIdentidad, s.ProvinciaId, s.Direccion), ct);
        return StatusCode(StatusCodes.Status201Created, usuario);
    }

    [HttpPut("{usuarioId:guid}")]
    [ProducesResponseType<UsuarioAdminDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Actualizar(
        Guid usuarioId, [FromBody] ActualizarUsuarioPanelRequest s, CancellationToken ct)
    {
        var usuario = await mediador.Send(new ActualizarUsuarioPanelCommand(
            usuarioId, s.Correo, s.Nombres, s.Apellidos, s.Rol, s.Estado,
            s.FarmaciaId, s.AlmacenId, s.MunicipioId, s.Telefono, s.CarnetIdentidad,
            s.ProvinciaId, s.Direccion, s.ContrasenaTemporal), ct);
        return usuario is null ? NotFound() : Ok(usuario);
    }

    [HttpDelete("{usuarioId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Eliminar(Guid usuarioId, CancellationToken ct)
    {
        var eliminado = await mediador.Send(new EliminarUsuarioPanelCommand(usuarioId), ct);
        return eliminado ? NoContent() : NotFound();
    }
}
