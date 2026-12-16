using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Contacto;

/// <param name="Contacto">Correo o teléfono por el que se puede responder.</param>
/// <param name="SitioWeb">Campo oculto en el formulario: solo lo rellena un programa automático.</param>
public sealed record EnviarMensajeContactoRequest(
    string Nombre, string Contacto, string Asunto, string Mensaje, string? SitioWeb = null);

/// <summary>Cualquiera escribe desde «Contáctenos»; si tiene la sesión abierta, el mensaje queda ligado a su cuenta.</summary>
public sealed record EnviarMensajeContactoCommand(EnviarMensajeContactoRequest Datos) : IRequest;

public sealed partial class EnviarMensajeContactoValidator : AbstractValidator<EnviarMensajeContactoCommand>
{
    public const int MaximoMensaje = 2000;

    public EnviarMensajeContactoValidator()
    {
        RuleFor(x => x.Datos.Nombre).Must(n => n?.Trim().Length >= 2).WithMessage("Escribe tu nombre.")
            .MaximumLength(150).OverridePropertyName("nombre");
        RuleFor(x => x.Datos.Contacto).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Escribe un correo o un teléfono para responderte.")
            .MaximumLength(254)
            .Must(EsContactoValido).WithMessage("Escribe un correo válido o un teléfono de al menos 8 dígitos.")
            .OverridePropertyName("contacto");
        RuleFor(x => x.Datos.Asunto).NotEmpty().WithMessage("Elige el asunto.")
            .MaximumLength(200).OverridePropertyName("asunto");
        RuleFor(x => x.Datos.Mensaje).Must(m => m?.Trim().Length >= 10)
            .WithMessage("Cuéntanos un poco más: al menos 10 caracteres.")
            .MaximumLength(MaximoMensaje).OverridePropertyName("mensaje");
    }

    private static bool EsContactoValido(string contacto)
    {
        var valor = contacto.Trim();
        if (valor.Contains('@')) return Correo().IsMatch(valor);
        return Telefono().IsMatch(valor) && valor.Count(char.IsDigit) >= 8;
    }

    [System.Text.RegularExpressions.GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial System.Text.RegularExpressions.Regex Correo();

    [System.Text.RegularExpressions.GeneratedRegex(@"^\+?[\d\s\-()]+$")]
    private static partial System.Text.RegularExpressions.Regex Telefono();
}

public sealed class EnviarMensajeContactoHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<EnviarMensajeContactoCommand>
{
    public async Task Handle(EnviarMensajeContactoCommand cmd, CancellationToken ct)
    {
        var datos = cmd.Datos;
        // A un programa automático se le responde como si se hubiera guardado, para que no insista
        if (!string.IsNullOrWhiteSpace(datos.SitioWeb)) return;

        db.MensajesContacto.Add(new MensajeContacto
        {
            UsuarioId = actual.Id,
            Nombre = datos.Nombre.Trim(),
            Contacto = datos.Contacto.Trim(),
            Asunto = datos.Asunto.Trim(),
            Mensaje = datos.Mensaje.Trim(),
            Estado = EstadoMensajeContacto.Nuevo,
        });
        await db.SaveChangesAsync(ct);
    }
}

/// <param name="Registrado">Si lo envió alguien con la sesión abierta.</param>
/// <param name="Respuesta">Cómo se atendió, anotado por el administrador.</param>
public sealed record MensajeContactoDto(
    Guid Id, string Nombre, string Contacto, string Asunto, string Mensaje, EstadoMensajeContacto Estado,
    bool Registrado, DateTime RecibidoEn, string? Respuesta, string? RespondidoPor, DateTime? RespondidoEn);

/// <summary>Bandeja del administrador, del mensaje más reciente al más antiguo.</summary>
public sealed record ListarMensajesContactoQuery(EstadoMensajeContacto? Estado, int Pagina, int TamanoPagina)
    : IRequest<PaginaDto<MensajeContactoDto>>;

public sealed class ListarMensajesContactoValidator : AbstractValidator<ListarMensajesContactoQuery>
{
    public ListarMensajesContactoValidator()
    {
        RuleFor(q => q.Pagina).GreaterThan(0);
        RuleFor(q => q.TamanoPagina).InclusiveBetween(1, 100);
    }
}

public sealed class ListarMensajesContactoHandler(IAbastoDbContext db)
    : IRequestHandler<ListarMensajesContactoQuery, PaginaDto<MensajeContactoDto>>
{
    public async Task<PaginaDto<MensajeContactoDto>> Handle(ListarMensajesContactoQuery q, CancellationToken ct)
    {
        var mensajes = db.MensajesContacto.AsNoTracking();
        if (q.Estado is { } estado) mensajes = mensajes.Where(m => m.Estado == estado);

        var total = await mensajes.CountAsync(ct);
        var items = await mensajes.OrderByDescending(m => m.CreadoEn).ThenByDescending(m => m.Id)
            .Skip((q.Pagina - 1) * q.TamanoPagina).Take(q.TamanoPagina)
            .Proyectar(db)
            .ToListAsync(ct);
        return BuscarProductosHandler.Paginar(items, total, q.Pagina, q.TamanoPagina);
    }
}

/// <param name="Respuesta">Obligatoria al marcarlo como respondido: cómo se atendió.</param>
public sealed record CambiarEstadoMensajeRequest(EstadoMensajeContacto Estado, string? Respuesta = null);

/// <summary>
/// Leído al abrirlo, respondido cuando se atendió o archivado si no requiere nada. No vuelve a «Nuevo»:
/// eso sirve para saber qué no ha visto nadie.
/// </summary>
public sealed record CambiarEstadoMensajeCommand(Guid Id, CambiarEstadoMensajeRequest Datos)
    : IRequest<MensajeContactoDto>;

public sealed class CambiarEstadoMensajeValidator : AbstractValidator<CambiarEstadoMensajeCommand>
{
    public CambiarEstadoMensajeValidator()
    {
        RuleFor(x => x.Datos.Estado).NotEqual(EstadoMensajeContacto.Nuevo)
            .WithMessage("Un mensaje abierto no vuelve a estar nuevo.").OverridePropertyName("estado");
        RuleFor(x => x.Datos.Respuesta).NotEmpty().WithMessage("Anota cómo se respondió.")
            .OverridePropertyName("respuesta").When(x => x.Datos.Estado == EstadoMensajeContacto.Respondido);
        RuleFor(x => x.Datos.Respuesta).MaximumLength(EnviarMensajeContactoValidator.MaximoMensaje)
            .OverridePropertyName("respuesta");
    }
}

public sealed class CambiarEstadoMensajeHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<CambiarEstadoMensajeCommand, MensajeContactoDto>
{
    public async Task<MensajeContactoDto> Handle(CambiarEstadoMensajeCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        var mensaje = await db.MensajesContacto.SingleOrDefaultAsync(m => m.Id == cmd.Id, ct)
            ?? throw new NoEncontradoException("El mensaje solicitado no existe.");
        var datos = cmd.Datos;

        // Abrir de nuevo un mensaje ya atendido no lo devuelve a «Leído»
        var soloLectura = datos.Estado == EstadoMensajeContacto.Leido && mensaje.Estado != EstadoMensajeContacto.Nuevo;
        if (!soloLectura && mensaje.Estado != datos.Estado)
        {
            mensaje.Estado = datos.Estado;
            if (datos.Estado == EstadoMensajeContacto.Respondido)
            {
                mensaje.Respuesta = datos.Respuesta.NuloSiVacio();
                mensaje.RespondidoPorId = usuarioId;
                mensaje.RespondidoEn = reloj.GetUtcNow().UtcDateTime;
            }
            await db.SaveChangesAsync(ct);
        }

        return await db.MensajesContacto.AsNoTracking().Where(m => m.Id == mensaje.Id).Proyectar(db).SingleAsync(ct);
    }
}

internal static class ProyeccionMensajes
{
    public static IQueryable<MensajeContactoDto> Proyectar(this IQueryable<MensajeContacto> mensajes, IAbastoDbContext db) =>
        from m in mensajes
        join u in db.Usuarios on m.RespondidoPorId equals u.Id into respondio
        from u in respondio.DefaultIfEmpty()
        select new MensajeContactoDto(
            m.Id, m.Nombre, m.Contacto, m.Asunto, m.Mensaje, m.Estado, m.UsuarioId != null, m.CreadoEn,
            m.Respuesta, u == null ? null : u.Nombres + " " + u.Apellidos, m.RespondidoEn);
}
