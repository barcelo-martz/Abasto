using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Abasto.Application.Features.Recetas;

/// <summary>Lo que se necesita de un producto para reconocerlo en una receta.</summary>
public sealed record ProductoCotejable(
    Guid Id, string Nombre, string? NombreComercial, string? Concentracion, IReadOnlyList<string> PrincipiosActivos);

/// <param name="Linea">El renglón de la receta donde se reconoció, tal como se leyó.</param>
/// <param name="Confianza">De 0 a 1: por debajo de <see cref="CotejadorReceta.ConfianzaSegura"/> conviene revisarlo.</param>
/// <param name="Opciones">Productos posibles, el más probable primero.</param>
public sealed record MedicamentoReconocido(string Linea, decimal Confianza, IReadOnlyList<Guid> Opciones);

/// <summary>
/// Reconoce los medicamentos del catálogo en el texto de una receta. Tolera los errores típicos de la
/// lectura («Amoxicilna») y, si la receta dice la concentración, prefiere el producto que la tiene.
/// </summary>
public static partial class CotejadorReceta
{
    public const decimal ConfianzaSegura = 0.85m;
    private const int MaximoOpciones = 5;

    private sealed record Nombre(string[] Palabras, List<(Guid Id, bool Propio)> Productos);

    public static IReadOnlyList<MedicamentoReconocido> Cotejar(string texto, IReadOnlyList<ProductoCotejable> catalogo)
    {
        var nombres = IndexarNombres(catalogo);
        var porId = catalogo.ToDictionary(p => p.Id);
        var reconocidos = new List<MedicamentoReconocido>();
        var vistos = new HashSet<Guid>();

        foreach (var linea in texto.Split('\n').Select(l => l.Trim()).Where(l => l.Length > 0))
        {
            var palabras = Palabras(linea);
            if (!palabras.Any(EsSignificativa)) continue;
            var numeros = Numeros(linea);

            var coincidencias = nombres
                .Select(n => (Nombre: n, Parecido: Parecido(n.Palabras, palabras)))
                .Where(c => c.Parecido > 0)
                .ToList();
            // «Ácido fólico» ya incluye a un posible «Ácido»: se queda el nombre más completo
            coincidencias.RemoveAll(c => coincidencias.Any(o =>
                o.Nombre.Palabras.Length > c.Nombre.Palabras.Length && c.Nombre.Palabras.All(o.Nombre.Palabras.Contains)));

            foreach (var (nombre, parecido) in coincidencias.OrderByDescending(c => c.Parecido))
            {
                var opciones = nombre.Productos
                    .Select(x => (x.Id, x.Propio, Concentracion: CoincideConcentracion(porId[x.Id], numeros)))
                    .OrderByDescending(x => x.Concentracion)
                    .ThenByDescending(x => x.Propio)
                    .ThenBy(x => porId[x.Id].Nombre, StringComparer.Create(CultureInfo.GetCultureInfo("es"), true))
                    .Select(x => x.Id)
                    .Take(MaximoOpciones)
                    .ToList();
                // El mismo medicamento escrito dos veces se muestra una sola
                if (!vistos.Add(opciones[0])) continue;

                // Si la receta dice una concentración que ningún producto tiene, hay que revisarlo
                var sinConcentracion = numeros.Count > 0 && !CoincideConcentracion(porId[opciones[0]], numeros);
                var confianza = (decimal)parecido * (sinConcentracion ? 0.8m : 1m);
                reconocidos.Add(new MedicamentoReconocido(linea, Math.Round(confianza, 2), opciones));
            }
        }
        return reconocidos;
    }

    private static List<Nombre> IndexarNombres(IReadOnlyList<ProductoCotejable> catalogo)
    {
        var nombres = new Dictionary<string, Nombre>();
        void Agregar(string? texto, Guid id, bool propio)
        {
            if (string.IsNullOrWhiteSpace(texto)) return;
            var palabras = Palabras(texto).Where(EsSignificativa).Distinct().ToArray();
            if (palabras.Length == 0) return;
            var clave = string.Join(' ', palabras);
            if (!nombres.TryGetValue(clave, out var nombre))
                nombres[clave] = nombre = new Nombre(palabras, []);
            var previo = nombre.Productos.FindIndex(x => x.Id == id);
            if (previo < 0) nombre.Productos.Add((id, propio));
            else if (propio) nombre.Productos[previo] = (id, true);
        }

        foreach (var producto in catalogo)
        {
            Agregar(producto.Nombre, producto.Id, propio: true);
            Agregar(producto.NombreComercial, producto.Id, propio: true);
            foreach (var principio in producto.PrincipiosActivos) Agregar(principio, producto.Id, propio: false);
        }
        return [.. nombres.Values];
    }

    /// <summary>Cuánto se parece el renglón al nombre: 0 si falta alguna de sus palabras.</summary>
    private static double Parecido(string[] nombre, string[] linea)
    {
        var total = 0.0;
        foreach (var palabra in nombre)
        {
            var mejor = 0.0;
            foreach (var leida in linea)
            {
                var distancia = Distancia(palabra, leida, ErroresTolerados(palabra.Length));
                if (distancia is { } d) mejor = Math.Max(mejor, 1 - (double)d / Math.Max(palabra.Length, leida.Length));
            }
            if (mejor == 0) return 0;
            total += mejor;
        }
        return total / nombre.Length;
    }

    private static int ErroresTolerados(int largo) => largo switch { < 5 => 0, < 8 => 1, _ => 2 };

    /// <summary>Distancia de edición, o nulo si pasa del máximo.</summary>
    private static int? Distancia(string a, string b, int maximo)
    {
        if (Math.Abs(a.Length - b.Length) > maximo) return null;
        var previa = new int[b.Length + 1];
        var actual = new int[b.Length + 1];
        for (var j = 0; j <= b.Length; j++) previa[j] = j;
        for (var i = 1; i <= a.Length; i++)
        {
            actual[0] = i;
            var minimo = actual[0];
            for (var j = 1; j <= b.Length; j++)
            {
                var costo = a[i - 1] == b[j - 1] ? 0 : 1;
                actual[j] = Math.Min(Math.Min(actual[j - 1] + 1, previa[j] + 1), previa[j - 1] + costo);
                minimo = Math.Min(minimo, actual[j]);
            }
            if (minimo > maximo) return null;
            (previa, actual) = (actual, previa);
        }
        return previa[b.Length] <= maximo ? previa[b.Length] : null;
    }

    /// <summary>Todas las cifras de la concentración del producto aparecen en el renglón.</summary>
    private static bool CoincideConcentracion(ProductoCotejable producto, IReadOnlySet<string> numeros)
    {
        if (producto.Concentracion is null || numeros.Count == 0) return false;
        var propios = Numeros(producto.Concentracion);
        return propios.Count > 0 && propios.IsSubsetOf(numeros);
    }

    private static HashSet<string> Numeros(string texto) =>
        [.. Numero().Matches(texto).Select(m => m.Value.Replace(',', '.'))];

    private static bool EsSignificativa(string palabra) => palabra.Length >= 4 && !palabra.All(char.IsAsciiDigit);

    /// <summary>En minúsculas y sin acentos: «Ácido Fólico» y «acido folico» son lo mismo.</summary>
    private static string[] Palabras(string texto)
    {
        var descompuesto = texto.ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var limpio = new StringBuilder(descompuesto.Length);
        foreach (var c in descompuesto)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            limpio.Append(char.IsLetterOrDigit(c) ? c : ' ');
        }
        return limpio.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries);
    }

    [GeneratedRegex(@"\d+(?:[.,]\d+)?")]
    private static partial Regex Numero();
}
