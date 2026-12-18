using System.Text.Json;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Alertas;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using FluentValidation.Results;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Parametros;

/// <summary>Un parámetro que el administrador puede cambiar, con sus límites razonables.</summary>
internal sealed record DefinicionParametro(
    string Clave, string Grupo, string Etiqueta, string Ayuda, string Unidad, int Minimo, int Maximo, int PorDefecto);

/// <summary>
/// Solo los parámetros que el sistema ya usa: mostrar los de funciones que no existen haría creer que cambiarlos
/// tiene algún efecto. Los valores por defecto son los mismos que usa el código si falta el dato.
/// </summary>
internal static class CatalogoParametros
{
    public const string HorasVerificada = "confianza.horasVerificada";
    public const string HorasDesactualizada = "confianza.horasDesactualizada";
    public const string UmbralBajoPct = "stock.umbralBajoPct";

    public static readonly IReadOnlyList<DefinicionParametro> Todos =
    [
        new(HorasVerificada, "Confianza del dato", "Dato verificado durante",
            "Mientras no pasen estas horas desde que la farmacia confirmó su existencia, el portal la muestra como verificada.",
            "horas", 1, 720, 48),
        new(HorasDesactualizada, "Confianza del dato", "Dato desactualizado después de",
            "Pasadas estas horas sin confirmar, el portal la muestra como desactualizada. Entre los dos plazos, como estimada.",
            "horas", 2, 2160, 168),
        new(UmbralBajoPct, "Existencias", "Poca existencia sin mínimo",
            "Si un producto no tiene mínimo, se marca con poca existencia cuando queda este porcentaje de su máximo o menos.",
            "% del máximo", 1, 100, 20),
        new("auth.maxIntentosFallidos", "Seguridad", "Intentos antes de bloquear la cuenta",
            "Contraseñas incorrectas seguidas que se permiten antes de bloquear el acceso.",
            "intentos", 3, 20, 5),
        new("auth.minutosBloqueo", "Seguridad", "Duración del bloqueo",
            "Cuánto tiempo queda bloqueada una cuenta tras demasiados intentos fallidos.",
            "minutos", 1, 1440, 15),
    ];

    public static readonly IReadOnlyDictionary<string, DefinicionParametro> PorClave =
        Todos.ToDictionary(d => d.Clave);
}

/// <param name="ActualizadoPor">Quién lo cambió por última vez; nulo si conserva el valor inicial.</param>
public sealed record ParametroDto(
    string Clave, string Grupo, string Etiqueta, string Ayuda, string Unidad, int Valor, int Minimo, int Maximo,
    int PorDefecto, string? ActualizadoPor, DateTime? ActualizadoEn);

/// <summary>Los parámetros que se pueden ajustar, en el orden en que se muestran.</summary>
public sealed record ListarParametrosQuery : IRequest<IReadOnlyList<ParametroDto>>;

public sealed class ListarParametrosHandler(IAbastoDbContext db)
    : IRequestHandler<ListarParametrosQuery, IReadOnlyList<ParametroDto>>
{
    public Task<IReadOnlyList<ParametroDto>> Handle(ListarParametrosQuery q, CancellationToken ct) =>
        Listar(db, ct);

    internal static async Task<IReadOnlyList<ParametroDto>> Listar(IAbastoDbContext db, CancellationToken ct)
    {
        var claves = CatalogoParametros.Todos.Select(d => d.Clave).ToList();
        var guardados = await (
                from p in db.ParametrosSistema.AsNoTracking()
                join u in db.Usuarios on p.ActualizadoPorId equals u.Id into quien
                from u in quien.DefaultIfEmpty()
                where claves.Contains(p.Clave)
                select new
                {
                    p.Clave,
                    p.Valor,
                    p.ActualizadoEn,
                    Por = u == null ? null : u.Nombres + " " + u.Apellidos,
                })
            .ToDictionaryAsync(p => p.Clave, ct);

        return CatalogoParametros.Todos.Select(d =>
        {
            var guardado = guardados.GetValueOrDefault(d.Clave);
            var valor = int.TryParse(guardado?.Valor, out var n) ? n : d.PorDefecto;
            return new ParametroDto(
                d.Clave, d.Grupo, d.Etiqueta, d.Ayuda, d.Unidad, valor, d.Minimo, d.Maximo, d.PorDefecto,
                guardado?.Por, guardado?.Por is null ? null : guardado.ActualizadoEn);
        }).ToList();
    }
}

/// <param name="Valores">Solo los que cambian, por clave.</param>
public sealed record GuardarParametrosRequest(IReadOnlyDictionary<string, int> Valores);

/// <summary>Cambia parámetros. Surten efecto en la siguiente consulta: el portal calcula la confianza al leer.</summary>
public sealed record GuardarParametrosCommand(IReadOnlyDictionary<string, int> Valores)
    : IRequest<IReadOnlyList<ParametroDto>>;

public sealed class GuardarParametrosHandler(IAbastoDbContext db, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<GuardarParametrosCommand, IReadOnlyList<ParametroDto>>
{
    public async Task<IReadOnlyList<ParametroDto>> Handle(GuardarParametrosCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        if (actual.Rol != RolUsuario.Administrador)
            throw new ProhibidoException("Solo el administrador cambia los parámetros del sistema.");

        var actuales = (await ListarParametrosHandler.Listar(db, ct)).ToDictionary(p => p.Clave, p => p.Valor);
        Comprobar(cmd.Valores, actuales);

        var cambian = cmd.Valores.Where(v => actuales[v.Key] != v.Value).ToList();
        if (cambian.Count == 0) return await ListarParametrosHandler.Listar(db, ct);

        var claves = cambian.Select(c => c.Key).ToList();
        var filas = await db.ParametrosSistema.Where(p => claves.Contains(p.Clave)).ToDictionaryAsync(p => p.Clave, ct);
        foreach (var (clave, valor) in cambian)
        {
            if (!filas.TryGetValue(clave, out var fila))
            {
                fila = new ParametroSistema
                {
                    Clave = clave,
                    Tipo = TipoParametro.Entero,
                    Descripcion = CatalogoParametros.PorClave[clave].Etiqueta,
                };
                db.ParametrosSistema.Add(fila);
            }
            fila.Valor = valor.ToString();
            fila.ActualizadoPorId = usuarioId;
            db.AuditLogs.Add(new AuditLog
            {
                UsuarioId = usuarioId,
                Accion = "PARAMETRO_ACTUALIZADO",
                Entidad = nameof(ParametroSistema),
                EntidadId = fila.Id,
                DatosAnteriores = JsonSerializer.Serialize(new { clave, valor = actuales[clave] }),
                DatosNuevos = JsonSerializer.Serialize(new { clave, valor }),
            });
        }
        await db.SaveChangesAsync(ct);

        // Con otro umbral, cambia qué productos tienen poca existencia: las alertas se ponen al día ya
        if (claves.Contains(CatalogoParametros.UmbralBajoPct))
            await RevisarAlertasHandler.RevisarTodas(db, reloj, ct);

        return await ListarParametrosHandler.Listar(db, ct);
    }

    /// <summary>Revisa todos los valores antes de guardar nada, para señalar juntos los que fallan.</summary>
    private static void Comprobar(IReadOnlyDictionary<string, int> valores, Dictionary<string, int> actuales)
    {
        var errores = new List<ValidationFailure>();
        if (valores.Count == 0) errores.Add(new("valores", "No hay cambios que guardar."));

        foreach (var (clave, valor) in valores)
        {
            if (!CatalogoParametros.PorClave.TryGetValue(clave, out var d))
                errores.Add(new(clave, "Ese parámetro no existe o no se puede cambiar."));
            else if (valor < d.Minimo || valor > d.Maximo)
                errores.Add(new(clave, $"Debe estar entre {d.Minimo} y {d.Maximo} {d.Unidad}."));
        }

        int Final(string clave) => valores.TryGetValue(clave, out var v) ? v : actuales[clave];
        if (Final(CatalogoParametros.HorasVerificada) >= Final(CatalogoParametros.HorasDesactualizada))
            errores.Add(new(CatalogoParametros.HorasDesactualizada,
                "Debe ser mayor que el plazo en que el dato se considera verificado."));

        if (errores.Count > 0) throw new ValidationException(errores);
    }
}
