using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Cuenta;

/// <param name="MunicipioId">Dónde lo espera; nulo para cualquier farmacia.</param>
/// <param name="Activo">Esperando; falso cuando ya se avisó.</param>
/// <param name="AvisadoEn">Cuándo llegó y se avisó.</param>
public sealed record AvisoLlegadaDto(
    Guid Id, Guid ProductoId, string Nombre, string? Concentracion, Guid? MunicipioId, string? Municipio,
    bool Activo, DateTime CreadoEn, DateTime? AvisadoEn);

/// <param name="MunicipioId">Nulo para avisar cuando llegue a cualquier farmacia.</param>
public sealed record CrearAvisoLlegadaRequest(Guid ProductoId, Guid? MunicipioId = null);

/// <summary>Los avisos del ciudadano: primero los que esperan; luego los cumplidos en el último mes.</summary>
public sealed record ListarAvisosLlegadaQuery : IRequest<IReadOnlyList<AvisoLlegadaDto>>;

public sealed class ListarAvisosLlegadaHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<ListarAvisosLlegadaQuery, IReadOnlyList<AvisoLlegadaDto>>
{
    public async Task<IReadOnlyList<AvisoLlegadaDto>> Handle(ListarAvisosLlegadaQuery q, CancellationToken ct)
    {
        var usuarioId = actual.AsegurarCiudadano();
        var desde = reloj.GetUtcNow().UtcDateTime.AddDays(-AvisosLlegada.DiasCumplidosVisibles);
        var avisos = await db.AvisosDe(usuarioId, s => s.Activa || s.UltimaNotificacionEn >= desde).ToListAsync(ct);
        return avisos.OrderByDescending(a => a.Activo).ThenByDescending(a => a.AvisadoEn ?? a.CreadoEn).ToList();
    }
}

/// <summary>
/// «Avísame cuando llegue»: solo para lo que ahora no hay en el ámbito. Pedirlo otra vez devuelve el mismo aviso.
/// </summary>
public sealed record CrearAvisoLlegadaCommand(CrearAvisoLlegadaRequest Datos) : IRequest<AvisoLlegadaDto>;

public sealed class CrearAvisoLlegadaValidator : AbstractValidator<CrearAvisoLlegadaCommand>
{
    public CrearAvisoLlegadaValidator() =>
        RuleFor(x => x.Datos.ProductoId).NotEmpty().WithMessage("Elige un medicamento.")
            .OverridePropertyName("productoId");
}

public sealed class CrearAvisoLlegadaHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<CrearAvisoLlegadaCommand, AvisoLlegadaDto>
{
    public async Task<AvisoLlegadaDto> Handle(CrearAvisoLlegadaCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.AsegurarCiudadano();
        var (productoId, municipioId) = cmd.Datos;

        var igual = await db.SuscripcionesAlerta.AsNoTracking()
            .Where(s => s.UsuarioId == usuarioId && s.Activa && s.ProductoId == productoId
                && s.MunicipioId == municipioId && s.FarmaciaId == null)
            .Select(s => s.Id).FirstOrDefaultAsync(ct);
        if (igual != Guid.Empty) return await Leer(usuarioId, igual, ct);

        if (!await db.Productos.AnyAsync(p => p.Id == productoId && p.Activo, ct))
            throw new NoEncontradoException("Ese medicamento no está en el catálogo.");
        if (municipioId is { } m && !await db.Municipios.AnyAsync(x => x.Id == m, ct))
            throw new NoEncontradoException("Ese municipio no existe.");

        var activos = await db.SuscripcionesAlerta.CountAsync(s => s.UsuarioId == usuarioId && s.Activa, ct);
        if (activos >= AvisosLlegada.MaximoActivos)
            throw new NoProcesableException(
                $"Tienes {AvisosLlegada.MaximoActivos} avisos esperando. Cancela alguno en «Mis avisos» para pedir otro.");

        var hay = await CalculoAlternativas.FarmaciasConExistencia(db, [productoId], municipioId, reloj.HoyEnCuba(), ct);
        if (hay.GetValueOrDefault(productoId) > 0)
            throw new ConflictoException("Ya hay en alguna farmacia: búscalo para ver dónde.");

        var aviso = new SuscripcionAlerta { UsuarioId = usuarioId, ProductoId = productoId, MunicipioId = municipioId };
        db.SuscripcionesAlerta.Add(aviso);
        await db.SaveChangesAsync(ct);
        return await Leer(usuarioId, aviso.Id, ct);
    }

    private Task<AvisoLlegadaDto> Leer(Guid usuarioId, Guid id, CancellationToken ct) =>
        db.AvisosDe(usuarioId, s => s.Id == id).SingleAsync(ct);
}

/// <summary>Quita un aviso, espere todavía o ya se haya cumplido.</summary>
public sealed record CancelarAvisoLlegadaCommand(Guid Id) : IRequest;

public sealed class CancelarAvisoLlegadaHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<CancelarAvisoLlegadaCommand>
{
    public async Task Handle(CancelarAvisoLlegadaCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.AsegurarCiudadano();
        var borrados = await db.SuscripcionesAlerta
            .Where(s => s.Id == cmd.Id && s.UsuarioId == usuarioId)
            .ExecuteDeleteAsync(ct);
        if (borrados == 0) throw new NoEncontradoException("Ese aviso no existe.");
    }
}

/// <summary>
/// Revisa los avisos que esperan: si el medicamento ya está en alguna farmacia en servicio del ámbito (sin contar lo
/// vencido), deja una notificación al ciudadano y da el aviso por cumplido. Lo lanza una revisión periódica.
/// </summary>
/// <returns>Cuántos avisos se cumplieron.</returns>
public sealed record RevisarAvisosLlegadaCommand : IRequest<int>;

public sealed class RevisarAvisosLlegadaHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<RevisarAvisosLlegadaCommand, int>
{
    public async Task<int> Handle(RevisarAvisosLlegadaCommand cmd, CancellationToken ct)
    {
        // Los de cuentas bloqueadas o desactivadas esperan: se avisan si la cuenta vuelve
        var pendientes = await db.SuscripcionesAlerta
            .Where(s => s.Activa && db.Usuarios.Any(u => u.Id == s.UsuarioId && u.Estado == EstadoUsuario.Activo))
            .ToListAsync(ct);
        if (pendientes.Count == 0) return 0;

        var hoy = reloj.HoyEnCuba();
        var productos = pendientes.Select(s => s.ProductoId).Distinct().ToList();
        var hay = await db.Inventarios.AsNoTracking()
            .Where(i => productos.Contains(i.ProductoId) && i.FarmaciaId != null
                && i.Farmacia!.Estado == EstadoUnidad.Activa && i.Producto.Activo
                && i.Cantidad > i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad))
            .Select(i => new
            {
                i.ProductoId,
                FarmaciaId = i.FarmaciaId!.Value,
                Farmacia = i.Farmacia!.Nombre,
                i.Farmacia.MunicipioId,
                Municipio = i.Farmacia.Municipio.Nombre,
            })
            .ToListAsync(ct);
        if (hay.Count == 0) return 0;

        var nombres = await db.Productos.AsNoTracking().Where(p => productos.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, p => AvisosLlegada.NombreCompleto(p.Nombre, p.Concentracion), ct);
        var ahora = reloj.GetUtcNow().UtcDateTime;
        var cumplidos = 0;
        foreach (var aviso in pendientes)
        {
            var donde = hay
                .Where(h => h.ProductoId == aviso.ProductoId
                    && (aviso.FarmaciaId is not { } f || h.FarmaciaId == f)
                    && (aviso.MunicipioId is not { } m || h.MunicipioId == m))
                .OrderBy(h => h.Farmacia)
                .ToList();
            if (donde.Count == 0) continue;

            var nombre = nombres[aviso.ProductoId];
            db.Notificaciones.Add(new Notificacion
            {
                UsuarioId = aviso.UsuarioId,
                Tipo = TipoNotificacion.DisponibilidadProducto,
                Titulo = AvisosLlegada.Recortar($"Ya hay {nombre}", 150),
                Mensaje = AvisosLlegada.Recortar(
                    AvisosLlegada.Mensaje(donde.Select(d => (d.Farmacia, d.Municipio)).ToList()), 500),
                ReferenciaTipo = AvisosLlegada.Referencia,
                ReferenciaId = aviso.Id,
            });
            aviso.Activa = false;
            aviso.UltimaNotificacionEn = ahora;
            cumplidos++;
        }
        await db.SaveChangesAsync(ct);
        return cumplidos;
    }
}

public static class AvisosLlegada
{
    public const int MaximoActivos = 20;
    public const int DiasCumplidosVisibles = 30;

    /// <summary>El tipo de referencia de sus notificaciones: el portal lleva a «Mis avisos».</summary>
    public const string Referencia = "AvisoLlegada";

    private const int FarmaciasNombradas = 3;

    public static string NombreCompleto(string nombre, string? concentracion) =>
        concentracion is { Length: > 0 } c && !nombre.Contains(c, StringComparison.OrdinalIgnoreCase)
            ? $"{nombre} {c}"
            : nombre;

    /// <summary>«Llegó a Farmacia X (Plaza).» o «Llegó a 5 farmacias: X (Plaza), Y (Cerro), Z (Playa) y 2 más.»</summary>
    public static string Mensaje(IReadOnlyList<(string Farmacia, string Municipio)> donde)
    {
        var nombradas = donde.Take(FarmaciasNombradas).Select(d => $"{d.Farmacia} ({d.Municipio})").ToList();
        if (donde.Count == 1) return $"Llegó a {nombradas[0]}. Llama antes de ir: puede acabarse.";
        var resto = donde.Count - nombradas.Count;
        var lista = resto > 0
            ? $"{string.Join(", ", nombradas)} y {resto} más"
            : $"{string.Join(", ", nombradas[..^1])} y {nombradas[^1]}";
        return $"Llegó a {donde.Count} farmacias: {lista}. Llama antes de ir: puede acabarse.";
    }

    public static string Recortar(string texto, int maximo) =>
        texto.Length <= maximo ? texto : texto[..(maximo - 1)] + "…";

    internal static IQueryable<AvisoLlegadaDto> AvisosDe(
        this IAbastoDbContext db, Guid usuarioId, System.Linq.Expressions.Expression<Func<SuscripcionAlerta, bool>> filtro) =>
        db.SuscripcionesAlerta.AsNoTracking()
            .Where(s => s.UsuarioId == usuarioId && s.FarmaciaId == null)
            .Where(filtro)
            .Join(db.Productos, s => s.ProductoId, p => p.Id, (s, p) => new { s, p })
            .Select(x => new AvisoLlegadaDto(
                x.s.Id, x.p.Id, x.p.Nombre, x.p.Concentracion, x.s.MunicipioId,
                db.Municipios.Where(m => m.Id == x.s.MunicipioId).Select(m => m.Nombre).FirstOrDefault(),
                x.s.Activa, x.s.CreadoEn, x.s.Activa ? null : x.s.UltimaNotificacionEn));
}
