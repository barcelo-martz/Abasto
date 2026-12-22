using System.IO.Compression;
using System.Text;
using System.Xml.Linq;
using Abasto.Domain.Enums;

namespace Abasto.Application.Features.Existencias;

/// <summary>Fila de una hoja, con el número que tiene en el archivo para poder señalarla.</summary>
internal sealed record FilaTabla(int Numero, IReadOnlyList<string> Celdas)
{
    public bool EstaVacia => Celdas.All(string.IsNullOrWhiteSpace);
}

/// <summary>El archivo no se puede leer como una tabla.</summary>
internal sealed class ArchivoIlegibleException(string mensaje) : Exception(mensaje);

/// <summary>
/// Lee la primera hoja de un CSV o de un libro de Excel como texto. No interpreta los valores:
/// eso le toca a quien conoce las columnas.
/// </summary>
internal static class LectorTabla
{
    /// <summary>Un libro comprimido no puede crecer más que esto al abrirlo.</summary>
    private const long TamanoMaximoDescomprimido = 40 * 1024 * 1024;

    public static IReadOnlyList<FilaTabla> Leer(Stream contenido, FormatoArchivo formato) =>
        formato == FormatoArchivo.Xlsx ? LeerXlsx(contenido) : LeerCsv(contenido);

    private static IReadOnlyList<FilaTabla> LeerCsv(Stream contenido)
    {
        using var memoria = new MemoryStream();
        contenido.CopyTo(memoria);
        var texto = Decodificar(memoria.ToArray());
        var separador = DetectarSeparador(texto);

        var filas = new List<FilaTabla>();
        var celdas = new List<string>();
        var celda = new StringBuilder();
        var entreComillas = false;
        var numero = 1;
        var inicioFila = 1;

        void CerrarCelda()
        {
            celdas.Add(celda.ToString());
            celda.Clear();
        }

        void CerrarFila()
        {
            CerrarCelda();
            filas.Add(new FilaTabla(inicioFila, celdas.ToArray()));
            celdas.Clear();
        }

        for (var i = 0; i < texto.Length; i++)
        {
            var c = texto[i];
            if (entreComillas)
            {
                if (c == '"' && i + 1 < texto.Length && texto[i + 1] == '"')
                {
                    celda.Append('"');
                    i++;
                }
                else if (c == '"') entreComillas = false;
                else
                {
                    if (c == '\n') numero++;
                    celda.Append(c);
                }
            }
            else if (c == '"' && celda.Length == 0) entreComillas = true;
            else if (c == separador) CerrarCelda();
            else if (c is '\r' or '\n')
            {
                if (c == '\r' && i + 1 < texto.Length && texto[i + 1] == '\n') i++;
                CerrarFila();
                inicioFila = ++numero;
            }
            else celda.Append(c);
        }
        if (entreComillas) throw new ArchivoIlegibleException("Hay unas comillas sin cerrar en el archivo.");
        if (celda.Length > 0 || celdas.Count > 0) CerrarFila();
        return filas;
    }

    /// <summary>Excel en Windows guarda los CSV en ANSI, no en UTF-8: sin esto, «Código» llegaría roto.</summary>
    private static string Decodificar(byte[] bytes)
    {
        var utf8 = new UTF8Encoding(false, throwOnInvalidBytes: true);
        try
        {
            var texto = utf8.GetString(bytes);
            return texto.Length > 0 && texto[0] == '\uFEFF' ? texto[1..] : texto;
        }
        catch (DecoderFallbackException)
        {
            return Encoding.Latin1.GetString(bytes);
        }
    }

    /// <summary>Con la configuración regional de Cuba, Excel separa con punto y coma.</summary>
    private static char DetectarSeparador(string texto)
    {
        var fin = texto.IndexOfAny(['\r', '\n']);
        var cabecera = fin < 0 ? texto : texto[..fin];
        return new[] { ';', ',', '\t' }.MaxBy(s => cabecera.Count(c => c == s));
    }

    private static IReadOnlyList<FilaTabla> LeerXlsx(Stream contenido)
    {
        try
        {
            // Un zip se lee desde el final: hace falta poder moverse por el archivo
            using var copia = contenido.CanSeek ? null : new MemoryStream();
            if (copia is not null) contenido.CopyTo(copia);
            using var libro = new ZipArchive(copia ?? contenido, ZipArchiveMode.Read);
            var compartidos = LeerXml(libro, "xl/sharedStrings.xml") is { } sst
                ? sst.Root!.Elements(Ns("si")).Select(TextoDe).ToList()
                : [];
            var hoja = LeerXml(libro, RutaPrimeraHoja(libro))
                ?? throw new ArchivoIlegibleException("El libro no tiene ninguna hoja.");

            var filas = new List<FilaTabla>();
            foreach (var fila in hoja.Descendants(Ns("row")))
            {
                var numero = int.TryParse((string?)fila.Attribute("r"), out var r) ? r : filas.Count + 1;
                var celdas = new List<string>();
                foreach (var c in fila.Elements(Ns("c")))
                {
                    var columna = ColumnaDe((string?)c.Attribute("r")) ?? celdas.Count;
                    while (celdas.Count < columna) celdas.Add("");
                    celdas.Add(ValorDe(c, compartidos));
                }
                filas.Add(new FilaTabla(numero, celdas));
            }
            return filas;
        }
        catch (Exception e) when (e is InvalidDataException or System.Xml.XmlException)
        {
            throw new ArchivoIlegibleException("El archivo no es un libro de Excel válido (.xlsx).");
        }
    }

    private static XNamespace Principal => "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static XName Ns(string nombre) => Principal + nombre;

    private static XDocument? LeerXml(ZipArchive libro, string ruta)
    {
        var entrada = libro.GetEntry(ruta);
        if (entrada is null) return null;
        if (entrada.Length > TamanoMaximoDescomprimido)
            throw new ArchivoIlegibleException("El libro es demasiado grande.");
        using var flujo = entrada.Open();
        return XDocument.Load(flujo);
    }

    /// <summary>La primera hoja del libro, que no siempre se llama sheet1.</summary>
    private static string RutaPrimeraHoja(ZipArchive libro)
    {
        const string predeterminada = "xl/worksheets/sheet1.xml";
        var hoja = LeerXml(libro, "xl/workbook.xml")?.Descendants(Ns("sheet")).FirstOrDefault();
        XNamespace rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
        var id = (string?)hoja?.Attribute(rel + "id");
        if (id is null) return predeterminada;

        XNamespace paquete = "http://schemas.openxmlformats.org/package/2006/relationships";
        var destino = (string?)LeerXml(libro, "xl/_rels/workbook.xml.rels")?.Root?
            .Elements(paquete + "Relationship").FirstOrDefault(r => (string?)r.Attribute("Id") == id)?
            .Attribute("Target");
        if (destino is null) return predeterminada;
        return destino.StartsWith('/') ? destino[1..] : "xl/" + destino;
    }

    private static string TextoDe(XElement elemento) =>
        string.Concat(elemento.Descendants(Ns("t")).Select(t => t.Value));

    private static string ValorDe(XElement celda, List<string> compartidos)
    {
        var valor = celda.Element(Ns("v"))?.Value ?? "";
        return (string?)celda.Attribute("t") switch
        {
            "s" => int.TryParse(valor, out var i) && i >= 0 && i < compartidos.Count ? compartidos[i] : "",
            "inlineStr" => celda.Element(Ns("is")) is { } texto ? TextoDe(texto) : "",
            _ => valor,
        };
    }

    /// <summary>Posición de la columna a partir de la referencia de la celda: «C7» es la 2.</summary>
    private static int? ColumnaDe(string? referencia)
    {
        if (string.IsNullOrEmpty(referencia)) return null;
        var columna = 0;
        foreach (var c in referencia.TakeWhile(char.IsAsciiLetter))
            columna = columna * 26 + (char.ToUpperInvariant(c) - 'A' + 1);
        return columna == 0 ? null : columna - 1;
    }
}
