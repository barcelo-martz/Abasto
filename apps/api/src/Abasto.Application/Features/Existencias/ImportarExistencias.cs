using System.Globalization;
using System.Text;
using System.Text.Json;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Common.Security;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Existencias;

/// <param name="Anterior">Existencia del lote antes de la carga; cero si el lote es nuevo.</param>
public sealed record CambioImportacionDto(
    int Fila, string Codigo, string Nombre, string Lote, decimal Anterior, decimal Nueva,
    bool LoteNuevo, bool ProductoNuevo);

public sealed record FilaRechazadaDto(int Fila, string? Codigo, string? Lote, string Causa);

/// <param name="ImportacionId">Nulo en la vista previa: no se guardó nada.</param>
/// <param name="SinCambios">Filas válidas cuya cantidad ya coincidía con el sistema.</param>
public sealed record ResultadoImportacionDto(
    Guid? ImportacionId, bool Aplicada, int TotalFilas, int FilasValidas, int SinCambios,
    IReadOnlyList<CambioImportacionDto> Cambios, IReadOnlyList<FilaRechazadaDto> Rechazadas);

public sealed record ImportacionDto(
    Guid Id, string NombreArchivo, FormatoArchivo Formato, EstadoImportacion Estado, string Usuario,
    DateTime CreadaEn, int TotalFilas, int FilasValidas, int FilasConError,
    IReadOnlyList<FilaRechazadaDto> Rechazadas);

/// <summary>
/// Carga existencias desde un CSV o un libro de Excel. Cada fila dice cuánto hay de un lote: la diferencia
/// con el sistema se registra como ajuste. Sin <paramref name="Aplicar"/> solo se revisa el archivo.
/// </summary>
public sealed record ImportarExistenciasCommand(Unidad Unidad, string NombreArchivo, Stream Contenido, bool Aplicar)
    : IRequest<ResultadoImportacionDto>;

public sealed record ListarImportacionesQuery(Unidad Unidad) : IRequest<IReadOnlyList<ImportacionDto>>;

public sealed class ImportarExistenciasValidator : AbstractValidator<ImportarExistenciasCommand>
{
    public ImportarExistenciasValidator()
    {
        RuleFor(x => x.NombreArchivo).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Elige un archivo.")
            .MaximumLength(255).WithMessage("El nombre del archivo es demasiado largo.")
            .Must(n => ImportacionArchivo.FormatoDe(n) is not null)
            .WithMessage("Usa un archivo .csv o .xlsx.")
            .OverridePropertyName("archivo");
    }
}

internal static class ImportacionArchivo
{
    public const int MaximoFilas = 5000;
    public const string MotivoAjuste = "Carga desde archivo";

    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static FormatoArchivo? FormatoDe(string nombre) =>
        Path.GetExtension(nombre).ToLowerInvariant() switch
        {
            ".csv" => FormatoArchivo.Csv,
            ".xlsx" => FormatoArchivo.Xlsx,
            _ => null,
        };
}

public sealed class ImportarExistenciasHandler(
    IAbastoDbContext db, AlcanceService alcance, ICurrentUser actual, TimeProvider reloj)
    : IRequestHandler<ImportarExistenciasCommand, ResultadoImportacionDto>
{
    private enum Columna { Codigo, Lote, Vencimiento, Cantidad, Precio, Ubicacion }

    private static readonly Dictionary<string, Columna> Cabeceras = new()
    {
        ["codigo"] = Columna.Codigo, ["codigoproducto"] = Columna.Codigo, ["codigodelproducto"] = Columna.Codigo,
        ["lote"] = Columna.Lote, ["numerolote"] = Columna.Lote, ["numerodelote"] = Columna.Lote,
        ["vencimiento"] = Columna.Vencimiento, ["fechavencimiento"] = Columna.Vencimiento,
        ["fechadevencimiento"] = Columna.Vencimiento, ["vence"] = Columna.Vencimiento,
        ["cantidad"] = Columna.Cantidad, ["existencia"] = Columna.Cantidad,
        ["precio"] = Columna.Precio, ["preciounitario"] = Columna.Precio,
        ["ubicacion"] = Columna.Ubicacion,
    };

    private static readonly string[] FormatosFecha = ["yyyy-MM-dd", "d/M/yyyy", "d-M-yyyy", "d.M.yyyy"];

    private sealed record FilaLeida(
        int Numero, string Codigo, string Lote, DateOnly? Vencimiento, decimal Cantidad, decimal? Precio,
        string? Ubicacion);

    /// <summary>Una fila que no se puede aplicar. Sale del recorrido sin tocar nada.</summary>
    private sealed class FilaRechazada(string causa) : Exception(causa);

    public async Task<ResultadoImportacionDto> Handle(ImportarExistenciasCommand cmd, CancellationToken ct)
    {
        await alcance.AsegurarInventarioAsync(cmd.Unidad, modificar: true, ct);
        var usuarioId = actual.Id ?? throw new NoAutorizadoException("Inicia sesión para continuar.");
        var formato = ImportacionArchivo.FormatoDe(cmd.NombreArchivo)!.Value;

        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var umbrales = await UmbralesInventario.CargarAsync(db, ct);

        IReadOnlyList<FilaTabla> tabla;
        try
        {
            tabla = LectorTabla.Leer(cmd.Contenido, formato);
        }
        catch (ArchivoIlegibleException e)
        {
            throw Invalido(e.Message);
        }

        var cabecera = tabla.FirstOrDefault(f => !f.EstaVacia) ?? throw Invalido("El archivo está vacío.");
        var columnas = LeerCabecera(cabecera);
        // La exportación deja en blanco el lote y la cantidad de lo agotado: esa fila no pide nada
        var datos = tabla.SkipWhile(f => f != cabecera).Skip(1)
            .Where(f => !f.EstaVacia && !SinLoteNiCantidad(f, columnas))
            .ToList();
        if (datos.Count == 0) throw Invalido("El archivo no tiene filas con datos debajo de la cabecera.");
        if (datos.Count > ImportacionArchivo.MaximoFilas)
            throw Invalido($"El archivo tiene {datos.Count} filas: el máximo es {ImportacionArchivo.MaximoFilas}.");

        var rechazadas = new List<FilaRechazadaDto>();
        var leidas = new List<FilaLeida>();
        foreach (var fila in datos)
        {
            string? Celda(Columna c) =>
                columnas.TryGetValue(c, out var i) && i < fila.Celdas.Count ? fila.Celdas[i].NuloSiVacio() : null;
            try
            {
                leidas.Add(LeerFila(fila.Numero, Celda));
            }
            catch (FilaRechazada e)
            {
                rechazadas.Add(new FilaRechazadaDto(fila.Numero, Celda(Columna.Codigo), Celda(Columna.Lote), e.Message));
            }
        }

        var codigos = leidas.Select(f => f.Codigo).Distinct().ToList();
        var productos = await db.Productos.Include(p => p.Categoria)
            .Where(p => codigos.Contains(p.Codigo.ToUpper()))
            .ToDictionaryAsync(p => p.Codigo.ToUpperInvariant(), ct);
        var idsProductos = productos.Values.Select(p => p.Id).ToList();
        var inventarios = await db.Inventarios.De(cmd.Unidad).ConDetalle()
            .Where(i => idsProductos.Contains(i.ProductoId))
            .ToDictionaryAsync(i => i.ProductoId, ct);

        var importacion = new ImportacionInventario
        {
            FarmaciaId = cmd.Unidad.EsAlmacen ? null : cmd.Unidad.Id,
            AlmacenId = cmd.Unidad.EsAlmacen ? cmd.Unidad.Id : null,
            UsuarioId = usuarioId,
            NombreArchivo = Path.GetFileName(cmd.NombreArchivo),
            Formato = formato,
        };
        var motivo = $"{ImportacionArchivo.MotivoAjuste} «{importacion.NombreArchivo}»";

        var cambios = new List<CambioImportacionDto>();
        var vistas = new Dictionary<(Guid, string), int>();
        var nuevos = new HashSet<Guid>();
        var tocados = new HashSet<Inventario>();
        var sinCambios = 0;

        foreach (var fila in leidas)
        {
            try
            {
                if (!productos.TryGetValue(fila.Codigo, out var producto) || !producto.Activo)
                    throw new FilaRechazada($"No hay ningún producto activo con el código {fila.Codigo}.");
                if (vistas.TryGetValue((producto.Id, fila.Lote), out var anterior))
                    throw new FilaRechazada($"El lote {fila.Lote} de este producto ya está en la fila {anterior}.");

                var cambio = Aplicar(
                    cmd.Unidad, fila, producto, inventarios, nuevos, tocados, motivo, importacion.Id, usuarioId, ahora, hoy);
                vistas[(producto.Id, fila.Lote)] = fila.Numero;
                if (cambio is null) sinCambios++;
                else cambios.Add(cambio);
            }
            catch (FilaRechazada e)
            {
                rechazadas.Add(new FilaRechazadaDto(fila.Numero, fila.Codigo, fila.Lote, e.Message));
            }
        }

        foreach (var inventario in tocados)
        {
            inventario.Confirmar(usuarioId, ahora, hoy, umbrales.BajoPct);
            inventario.OrigenDato = OrigenDato.Archivo;
        }

        rechazadas.Sort((a, b) => a.Fila.CompareTo(b.Fila));
        var validas = cambios.Count + sinCambios;

        if (cmd.Aplicar)
        {
            importacion.TotalFilas = datos.Count;
            importacion.FilasValidas = validas;
            importacion.FilasConError = rechazadas.Count;
            importacion.Errores = rechazadas.Count == 0 ? null : JsonSerializer.Serialize(rechazadas, ImportacionArchivo.Json);
            importacion.Estado = validas == 0 ? EstadoImportacion.ConErrores : EstadoImportacion.Aplicada;
            importacion.AplicadaEn = validas == 0 ? null : ahora;
            db.ImportacionesInventario.Add(importacion);
            db.AuditLogs.Add(new AuditLog
            {
                UsuarioId = usuarioId,
                Accion = "INVENTARIO_IMPORTACION",
                Entidad = cmd.Unidad.EsAlmacen ? nameof(Almacen) : nameof(Farmacia),
                EntidadId = cmd.Unidad.Id,
            });
            await db.GuardarInventarioAsync(ct);
        }

        return new ResultadoImportacionDto(
            cmd.Aplicar ? importacion.Id : null, cmd.Aplicar && validas > 0, datos.Count, validas, sinCambios,
            cambios, rechazadas);
    }

    /// <summary>Lleva el lote a la cantidad de la fila. Nulo si ya la tenía.</summary>
    private CambioImportacionDto? Aplicar(
        Unidad unidad, FilaLeida fila, Producto producto, Dictionary<Guid, Inventario> inventarios,
        HashSet<Guid> nuevos, HashSet<Inventario> tocados, string motivo, Guid importacionId, Guid usuarioId,
        DateTime ahora, DateOnly hoy)
    {
        if (!inventarios.TryGetValue(producto.Id, out var inventario))
        {
            // No se añade un producto para dejarlo vacío
            if (fila.Cantidad == 0) return null;
            if (fila.Precio is null)
                throw new FilaRechazada("El producto no está en el inventario: indica su precio para añadirlo.");
            ValidarLoteNuevo(fila, producto, hoy);

            inventario = new Inventario
            {
                FarmaciaId = unidad.EsAlmacen ? null : unidad.Id,
                AlmacenId = unidad.EsAlmacen ? unidad.Id : null,
                ProductoId = producto.Id,
                Producto = producto,
                PrecioUnitario = fila.Precio.Value,
            };
            db.Inventarios.Add(inventario);
            inventarios[producto.Id] = inventario;
            nuevos.Add(inventario.Id);
        }

        var lote = inventario.Lotes.SingleOrDefault(l => l.Codigo == fila.Lote);
        var anterior = lote?.Cantidad ?? 0;
        if (lote is not null)
        {
            if (fila.Vencimiento is { } fecha && fecha != lote.FechaVencimiento)
                throw new FilaRechazada(
                    $"El lote ya está registrado con vencimiento {lote.FechaVencimiento:dd/MM/yyyy}.");
            if (fila.Cantidad > lote.Cantidad && lote.EstaVencido(hoy))
                throw new FilaRechazada("El lote está vencido: solo se puede reducir su existencia.");
        }
        else if (fila.Cantidad > 0)
        {
            ValidarLoteNuevo(fila, producto, hoy);
        }

        // El precio de venta lo fija la farmacia; el de un almacén es el costo promedio de lo que recibe
        if (fila.Precio is { } precio && !unidad.EsAlmacen) inventario.PrecioUnitario = precio;
        if (fila.Ubicacion is { } ubicacion) inventario.Ubicacion = ubicacion;
        tocados.Add(inventario);

        var diferencia = fila.Cantidad - anterior;
        if (diferencia == 0) return null;

        var loteNuevo = lote is null;
        if (lote is null)
        {
            lote = new LoteInventario
            {
                InventarioId = inventario.Id,
                Codigo = fila.Lote,
                FechaVencimiento = fila.Vencimiento,
            };
            // Add explícito: con la clave ya puesta, EF tomaría un lote agregado a la colección por existente
            db.LotesInventario.Add(lote);
            inventario.Lotes.Add(lote);
        }

        var tipo = nuevos.Contains(inventario.Id) ? TipoMovimiento.CargaInicial
            : diferencia > 0 ? TipoMovimiento.AjustePositivo
            : TipoMovimiento.AjusteNegativo;
        var movimiento = inventario.AplicarMovimiento(lote, tipo, Math.Abs(diferencia), motivo, usuarioId, ahora);
        movimiento.OrigenDato = OrigenDato.Archivo;
        movimiento.ReferenciaTipo = TipoReferenciaMovimiento.Importacion;
        movimiento.ReferenciaId = importacionId;
        db.MovimientosInventario.Add(movimiento);

        return new CambioImportacionDto(
            fila.Numero, producto.Codigo, NombreCompleto(producto), fila.Lote, anterior, fila.Cantidad,
            loteNuevo, nuevos.Contains(inventario.Id));
    }

    private static string NombreCompleto(Producto p) =>
        p.Concentracion is { } c && !p.Nombre.Contains(c, StringComparison.OrdinalIgnoreCase) ? $"{p.Nombre} {c}" : p.Nombre;

    private static void ValidarLoteNuevo(FilaLeida fila, Producto producto, DateOnly hoy)
    {
        if (fila.Vencimiento is null && producto.Tipo == TipoProducto.Medicamento)
            throw new FilaRechazada("Es un lote nuevo: indica su fecha de vencimiento.");
        if (fila.Vencimiento < hoy)
            throw new FilaRechazada("El lote está vencido: no se le puede dar entrada.");
    }

    private static bool SinLoteNiCantidad(FilaTabla fila, Dictionary<Columna, int> columnas) =>
        new[] { Columna.Lote, Columna.Cantidad }.All(c =>
            columnas[c] >= fila.Celdas.Count || string.IsNullOrWhiteSpace(fila.Celdas[columnas[c]]));

    private static Dictionary<Columna, int> LeerCabecera(FilaTabla cabecera)
    {
        var columnas = new Dictionary<Columna, int>();
        for (var i = 0; i < cabecera.Celdas.Count; i++)
            if (Cabeceras.TryGetValue(Clave(cabecera.Celdas[i]), out var columna))
                columnas.TryAdd(columna, i);

        var faltan = new[] { Columna.Codigo, Columna.Lote, Columna.Cantidad }
            .Where(c => !columnas.ContainsKey(c))
            .Select(c => c.ToString().ToLowerInvariant())
            .ToList();
        if (faltan.Count > 0)
            throw Invalido(
                $"Falta{(faltan.Count > 1 ? "n las columnas" : " la columna")} {string.Join(", ", faltan)} " +
                "en la primera fila. Descarga la plantilla para ver el formato.");
        return columnas;
    }

    private static FilaLeida LeerFila(int numero, Func<Columna, string?> celda)
    {
        var codigo = celda(Columna.Codigo)?.ToUpperInvariant()
            ?? throw new FilaRechazada("Falta el código del producto.");
        var lote = celda(Columna.Lote)?.ToUpperInvariant() ?? throw new FilaRechazada("Falta el número de lote.");
        if (lote.Length > 50) throw new FilaRechazada("El número de lote tiene más de 50 caracteres.");

        var textoCantidad = celda(Columna.Cantidad) ?? throw new FilaRechazada("Falta la cantidad.");
        var cantidad = Numero(textoCantidad)
            ?? throw new FilaRechazada($"La cantidad «{textoCantidad}» no es un número.");
        if (cantidad < 0) throw new FilaRechazada("La cantidad no puede ser negativa.");
        if (cantidad >= 1_000_000_000) throw new FilaRechazada("La cantidad es demasiado grande.");
        if (decimal.Round(cantidad, 2) != cantidad) throw new FilaRechazada("La cantidad admite hasta dos decimales.");

        decimal? precio = null;
        if (celda(Columna.Precio) is { } textoPrecio)
        {
            precio = Numero(textoPrecio) ?? throw new FilaRechazada($"El precio «{textoPrecio}» no es un número.");
            if (precio < 0 || precio >= 1_000_000_000_000) throw new FilaRechazada("El precio no es válido.");
            if (decimal.Round(precio.Value, 2) != precio) throw new FilaRechazada("El precio admite hasta dos decimales.");
        }

        DateOnly? vencimiento = null;
        if (celda(Columna.Vencimiento) is { } textoFecha)
            vencimiento = Fecha(textoFecha)
                ?? throw new FilaRechazada($"La fecha de vencimiento «{textoFecha}» no es válida. Usa día/mes/año.");

        var ubicacion = celda(Columna.Ubicacion);
        if (ubicacion?.Length > 120) throw new FilaRechazada("La ubicación tiene más de 120 caracteres.");

        return new FilaLeida(numero, codigo, lote, vencimiento, cantidad, precio, ubicacion);
    }

    /// <summary>Admite «12,5» y «12.5». Excel guarda a veces 12.000000000000002 donde se escribió 12.</summary>
    private static decimal? Numero(string texto)
    {
        var limpio = texto.Replace(" ", "").Replace("\u00A0", "");
        if (limpio.Contains(',') && !limpio.Contains('.')) limpio = limpio.Replace(',', '.');
        if (!decimal.TryParse(limpio, NumberStyles.Float, CultureInfo.InvariantCulture, out var valor)) return null;
        var redondeado = decimal.Round(valor, 2);
        return Math.Abs(valor - redondeado) < 0.000001m ? redondeado : valor;
    }

    /// <summary>Día/mes/año, año-mes-día o el número de serie con que Excel guarda las fechas.</summary>
    private static DateOnly? Fecha(string texto)
    {
        if (DateOnly.TryParseExact(texto, FormatosFecha, CultureInfo.InvariantCulture, DateTimeStyles.None, out var fecha))
            return fecha;
        if (DateTime.TryParseExact(texto, "yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture, DateTimeStyles.None, out var instante))
            return DateOnly.FromDateTime(instante);
        if (double.TryParse(texto, NumberStyles.Float, CultureInfo.InvariantCulture, out var serie)
            && serie is >= 36526 and < 73051) // de 2000 a 2099
            return DateOnly.FromDateTime(DateTime.FromOADate(Math.Floor(serie)));
        return null;
    }

    /// <summary>«Código», «codigo» y «Fecha de vencimiento» se reconocen igual.</summary>
    private static string Clave(string cabecera)
    {
        var sinAcentos = cabecera.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var clave = new StringBuilder();
        foreach (var c in sinAcentos)
            if (char.IsAsciiLetterOrDigit(c)) clave.Append(c);
        return clave.ToString();
    }

    private static ValidationException Invalido(string mensaje) => EscrituraInventario.Invalido("archivo", mensaje);
}

public sealed class ListarImportacionesHandler(IAbastoDbContext db, AlcanceService alcance)
    : IRequestHandler<ListarImportacionesQuery, IReadOnlyList<ImportacionDto>>
{
    public async Task<IReadOnlyList<ImportacionDto>> Handle(ListarImportacionesQuery q, CancellationToken ct)
    {
        await alcance.AsegurarInventarioAsync(q.Unidad, modificar: false, ct);
        var unidadId = q.Unidad.Id;
        var consulta = db.ImportacionesInventario.AsNoTracking();
        consulta = q.Unidad.EsAlmacen
            ? consulta.Where(i => i.AlmacenId == unidadId)
            : consulta.Where(i => i.FarmaciaId == unidadId);
        var importaciones = await consulta
            .OrderByDescending(i => i.CreadoEn)
            .Take(10)
            .Join(db.Usuarios, i => i.UsuarioId, u => u.Id, (i, u) => new { i, u.Nombres, u.Apellidos })
            .ToListAsync(ct);

        return importaciones.Select(x => new ImportacionDto(
            x.i.Id, x.i.NombreArchivo, x.i.Formato, x.i.Estado, $"{x.Nombres} {x.Apellidos}", x.i.CreadoEn,
            x.i.TotalFilas, x.i.FilasValidas, x.i.FilasConError,
            x.i.Errores is null
                ? []
                : JsonSerializer.Deserialize<List<FilaRechazadaDto>>(x.i.Errores, ImportacionArchivo.Json) ?? []))
            .ToList();
    }
}
