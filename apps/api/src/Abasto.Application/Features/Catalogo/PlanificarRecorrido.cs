using Abasto.Application.Common.Abstractions;
using FluentValidation;
using MediatR;

namespace Abasto.Application.Features.Catalogo;

/// <param name="ProductoIds">Los medicamentos de la lista, de 1 a 15.</param>
/// <param name="Latitud">Desde dónde sale la persona. Sin ubicación, el recorrido empieza en la primera parada.</param>
public sealed record RecorridoRequest(
    IReadOnlyList<Guid> ProductoIds, Guid? MunicipioId = null, double? Latitud = null, double? Longitud = null);

/// <param name="Orden">1 para la primera farmacia del recorrido.</param>
/// <param name="DistanciaDesdeAnteriorMetros">Desde la parada anterior, o desde la ubicación si es la primera.</param>
/// <param name="SegundosDesdeAnterior">A pie, solo si el camino va por las calles.</param>
/// <param name="Productos">Lo que conviene comprar aquí. Lo que ya se compró en una parada anterior no se repite.</param>
/// <param name="TambienTiene">Otros medicamentos de la lista que hay aquí, por si en otra parada se acabaron.</param>
public sealed record ParadaRecorridoDto(
    int Orden, Guid FarmaciaId, string Nombre, string Direccion, string Municipio, string? Telefono, double Latitud,
    double Longitud, double? DistanciaDesdeAnteriorMetros, double? SegundosDesdeAnterior,
    IReadOnlyList<ProductoEnFarmaciaDto> Productos, IReadOnlyList<Guid> TambienTiene);

public sealed record PuntoTrazadoDto(double Latitud, double Longitud);

/// <param name="SinFarmacia">Los medicamentos de la lista que no tiene ninguna farmacia del ámbito.</param>
/// <param name="PorCalles">Si las distancias y el trazado siguen las calles; si no, son en línea recta.</param>
/// <param name="Trazado">El camino por las calles, para dibujarlo; vacío si es en línea recta.</param>
public sealed record RecorridoDto(
    IReadOnlyList<ProductoListaDto> Productos, IReadOnlyList<ParadaRecorridoDto> Paradas,
    IReadOnlyList<Guid> SinFarmacia, double DistanciaTotalMetros, double? SegundosTotal, bool PorCalles,
    IReadOnlyList<PuntoTrazadoDto> Trazado);

/// <summary>
/// Planificar recorrido: las menos farmacias que juntas tienen todo lo posible de la lista, en el orden que hace el
/// camino más corto.
/// </summary>
public sealed record PlanificarRecorridoQuery(RecorridoRequest Datos) : IRequest<RecorridoDto>;

public sealed class PlanificarRecorridoValidator : AbstractValidator<PlanificarRecorridoQuery>
{
    public PlanificarRecorridoValidator()
    {
        RuleFor(x => x.Datos.ProductoIds).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Añade al menos un medicamento a la lista.")
            .Must(ids => ids.Count <= CoberturaListaValidator.MaximoProductos)
            .WithMessage($"La lista admite hasta {CoberturaListaValidator.MaximoProductos} medicamentos.")
            .OverridePropertyName("productoIds");
        RuleFor(x => x.Datos.Latitud).InclusiveBetween(-90, 90).OverridePropertyName("latitud");
        RuleFor(x => x.Datos.Longitud).InclusiveBetween(-180, 180).OverridePropertyName("longitud");
        RuleFor(x => x.Datos).Must(d => d.Latitud.HasValue == d.Longitud.HasValue)
            .WithMessage("La latitud y la longitud van juntas.").OverridePropertyName("latitud");
    }
}

/// <summary>
/// Elige las farmacias con distancias en línea recta (son cientos de candidatas) y, si el motor de rutas responde,
/// vuelve a ordenar las elegidas con las distancias a pie por las calles y trae el camino para dibujarlo.
/// </summary>
public sealed class PlanificarRecorridoHandler(IAbastoDbContext db, TimeProvider reloj, IServicioRutas rutas)
    : IRequestHandler<PlanificarRecorridoQuery, RecorridoDto>
{
    public async Task<RecorridoDto> Handle(PlanificarRecorridoQuery q, CancellationToken ct)
    {
        var d = q.Datos;
        var (productos, farmacias) = await CoberturaFarmacias.CalcularAsync(
            db, reloj, new CoberturaListaRequest(d.ProductoIds, d.MunicipioId, d.Latitud, d.Longitud), ct);

        var origen = d.Latitud is { } lat && d.Longitud is { } lng ? new Coordenada(lat, lng) : (Coordenada?)null;
        var candidatas = farmacias
            .Select(f => new FarmaciaCandidata(
                f.FarmaciaId, new Coordenada(f.Latitud, f.Longitud), f.Productos.Select(p => p.ProductoId).ToHashSet()))
            .ToList();
        var plan = PlanificadorRecorrido.Planificar(origen, candidatas);

        // Por las calles: reordenar con las distancias a pie y pedir el camino
        CaminoCalles? camino = null;
        var elegidas = plan.Paradas.Select(p => candidatas.First(c => c.FarmaciaId == p.FarmaciaId)).ToList();
        if (elegidas.Count + (origen is null ? 0 : 1) >= 2)
        {
            var puntos = Puntos(origen, elegidas);
            if (await rutas.DistanciasAsync(puntos, ct) is { } matriz)
            {
                plan = PlanificadorRecorrido.Reordenar(origen, elegidas, matriz);
                elegidas = plan.Paradas.Select(p => elegidas.First(c => c.FarmaciaId == p.FarmaciaId)).ToList();
                camino = await rutas.CaminoAsync(Puntos(origen, elegidas), ct);
            }
        }
        // Los tramos del camino empiezan en la ubicación si la hay
        var desfase = origen is null ? -1 : 0;
        TramoCalles? Tramo(int i) => camino is not null && i + desfase >= 0 ? camino.Tramos[i + desfase] : null;

        var porId = farmacias.ToDictionary(f => f.FarmaciaId);
        var paradas = plan.Paradas.Select((p, i) =>
        {
            var f = porId[p.FarmaciaId];
            var compra = p.Compra.ToHashSet();
            var tramo = Tramo(i);
            return new ParadaRecorridoDto(
                i + 1, f.FarmaciaId, f.Nombre, f.Direccion, f.Municipio, f.Telefono, f.Latitud, f.Longitud,
                tramo?.Metros ?? p.DistanciaDesdeAnteriorMetros, tramo?.Segundos,
                f.Productos.Where(x => compra.Contains(x.ProductoId)).OrderBy(x => Posicion(productos, x.ProductoId))
                    .ToList(),
                f.Productos.Where(x => !compra.Contains(x.ProductoId)).Select(x => x.ProductoId)
                    .OrderBy(id => Posicion(productos, id)).ToList());
        }).ToList();

        return new RecorridoDto(
            productos, paradas,
            productos.Where(p => p.FarmaciasConExistencia == 0).Select(p => p.ProductoId).ToList(),
            camino?.Tramos.Sum(t => t.Metros) ?? plan.DistanciaTotalMetros,
            camino?.Tramos.Sum(t => t.Segundos),
            camino is not null,
            camino?.Linea.Select(c => new PuntoTrazadoDto(c.Latitud, c.Longitud)).ToList() ?? []);
    }

    private static List<Coordenada> Puntos(Coordenada? origen, IEnumerable<FarmaciaCandidata> paradas)
    {
        var puntos = paradas.Select(p => p.Ubicacion).ToList();
        if (origen is { } o) puntos.Insert(0, o);
        return puntos;
    }

    private static int Posicion(IReadOnlyList<ProductoListaDto> productos, Guid id)
    {
        for (var i = 0; i < productos.Count; i++)
            if (productos[i].ProductoId == id) return i;
        return int.MaxValue;
    }
}

public static class CoordenadaExtensions
{
    /// <summary>En línea recta, sobre la superficie de la Tierra.</summary>
    public static double MetrosHasta(this Coordenada a, Coordenada b) =>
        Distancia.Metros(a.Latitud, a.Longitud, b.Latitud, b.Longitud);
}

/// <param name="Productos">Los medicamentos de la lista que tiene.</param>
public sealed record FarmaciaCandidata(Guid FarmaciaId, Coordenada Ubicacion, IReadOnlySet<Guid> Productos);

/// <param name="Compra">Lo que se compra en esta parada: lo que tiene y no se compró antes.</param>
public sealed record ParadaPlanificada(Guid FarmaciaId, double? DistanciaDesdeAnteriorMetros, IReadOnlyList<Guid> Compra);

public sealed record PlanRecorrido(IReadOnlyList<ParadaPlanificada> Paradas, double DistanciaTotalMetros);

/// <summary>
/// Calcula el recorrido sin tocar la base de datos. Elegir el menor grupo de farmacias que cubre la lista es el
/// problema de cobertura de conjuntos, y ordenarlas es el del viajante; los dos son NP-difíciles, así que se resuelven
/// con heurísticas conocidas, en tres pasos:
/// <list type="number">
/// <item>Cobertura voraz: cada vez se añade la farmacia que tiene más de lo que falta; a igualdad, la más cercana a la
/// ubicación o a las ya elegidas. Después se quitan las que sobran.</item>
/// <item>Orden: con pocas paradas se prueban todos los órdenes; con más, el vecino más cercano mejorado con 2-opt.</item>
/// <item>Mejora: se cambia una parada por otra farmacia que también tenga lo que solo ella aportaba, si el camino queda
/// más corto.</item>
/// </list>
/// <see cref="Planificar"/> usa la línea recta; <see cref="Reordenar"/> vuelve a ordenar las elegidas con las
/// distancias reales que dé el motor de rutas.
/// </summary>
public static class PlanificadorRecorrido
{
    /// <summary>Hasta este número de paradas se prueban todos los órdenes (8! = 40 320).</summary>
    private const int MaximoExacto = 8;

    private const int PasadasDeMejora = 4;

    /// <summary>Si el motor no encuentra camino entre dos puntos, se estima con la línea recta y este rodeo.</summary>
    private const double RodeoEstimado = 1.4;

    /// <summary>El índice de la ubicación de salida en las funciones de distancia.</summary>
    private const int Origen = -1;

    public static PlanRecorrido Planificar(Coordenada? origen, IReadOnlyList<FarmaciaCandidata> candidatas)
    {
        var universo = candidatas.SelectMany(c => c.Productos).ToHashSet();
        if (universo.Count == 0) return new PlanRecorrido([], 0);

        var elegidas = Cubrir(origen, candidatas, universo);
        elegidas = QuitarSobrantes(elegidas, universo);
        var ruta = OrdenarEnLineaRecta(origen, elegidas);
        ruta = Mejorar(origen, ruta, candidatas, universo);
        return Armar(origen is not null, ruta, LineaRecta(origen, ruta));
    }

    /// <summary>
    /// Ordena de nuevo unas paradas ya elegidas con una matriz de distancias: con ubicación, la fila y la columna 0
    /// son la ubicación y las paradas van de la 1 en adelante; sin ella, las paradas empiezan en la 0.
    /// </summary>
    public static PlanRecorrido Reordenar(
        Coordenada? origen, IReadOnlyList<FarmaciaCandidata> paradas, double?[][] matriz)
    {
        var desfase = origen is null ? 0 : 1;
        var recta = LineaRecta(origen, paradas);
        double D(int a, int b) =>
            matriz[a + desfase][b + desfase] is { } metros ? metros : recta(a, b) * RodeoEstimado;

        var orden = OrdenarIndices(paradas.Count, origen is not null, D);
        var ruta = orden.Select(i => paradas[i]).ToList();
        return Armar(origen is not null, ruta, (a, b) => D(Indice(a), Indice(b)));

        int Indice(int enRuta) => enRuta == Origen ? Origen : orden[enRuta];
    }

    private static List<FarmaciaCandidata> Cubrir(
        Coordenada? origen, IReadOnlyList<FarmaciaCandidata> candidatas, HashSet<Guid> universo)
    {
        var faltan = new HashSet<Guid>(universo);
        var elegidas = new List<FarmaciaCandidata>();
        while (faltan.Count > 0)
        {
            var anclas = elegidas.Select(e => e.Ubicacion).ToList();
            if (origen is { } o) anclas.Add(o);
            var mejor = candidatas
                .Where(c => !elegidas.Contains(c))
                .Select(c => new { c, Aporta = c.Productos.Count(faltan.Contains) })
                .Where(x => x.Aporta > 0)
                .OrderByDescending(x => x.Aporta)
                .ThenBy(x => anclas.Count == 0 ? 0 : anclas.Min(a => a.MetrosHasta(x.c.Ubicacion)))
                .ThenByDescending(x => x.c.Productos.Count)
                .ThenBy(x => x.c.FarmaciaId)
                .First().c;
            elegidas.Add(mejor);
            faltan.ExceptWith(mejor.Productos);
        }
        return elegidas;
    }

    /// <summary>La cobertura voraz puede dejar una parada cuyo aporte ya traen las siguientes: se quita.</summary>
    private static List<FarmaciaCandidata> QuitarSobrantes(List<FarmaciaCandidata> elegidas, HashSet<Guid> universo)
    {
        var quedan = new List<FarmaciaCandidata>(elegidas);
        foreach (var e in elegidas.AsEnumerable().Reverse())
        {
            var sin = quedan.Where(q => q != e).ToList();
            if (sin.Count > 0 && universo.IsSubsetOf(sin.SelectMany(s => s.Productos))) quedan = sin;
        }
        return quedan;
    }

    /// <summary>Distancia en línea recta entre posiciones de la lista; <see cref="Origen"/> es la ubicación.</summary>
    private static Func<int, int, double> LineaRecta(Coordenada? origen, IReadOnlyList<FarmaciaCandidata> paradas)
    {
        return (a, b) => Punto(a).MetrosHasta(Punto(b));

        Coordenada Punto(int i) => i == Origen ? origen!.Value : paradas[i].Ubicacion;
    }

    private static List<FarmaciaCandidata> OrdenarEnLineaRecta(Coordenada? origen, List<FarmaciaCandidata> paradas) =>
        OrdenarIndices(paradas.Count, origen is not null, LineaRecta(origen, paradas)).Select(i => paradas[i]).ToList();

    /// <summary>El orden de las paradas 0..n-1 que hace el camino más corto según la función de distancia.</summary>
    private static int[] OrdenarIndices(int n, bool conOrigen, Func<int, int, double> d)
    {
        var indices = Enumerable.Range(0, n).ToArray();
        if (n <= 1) return indices;
        if (n <= MaximoExacto)
        {
            int[]? mejor = null;
            var menor = double.MaxValue;
            foreach (var orden in Permutaciones(indices, 0))
            {
                var largo = Largo(conOrigen, orden, d);
                if (largo < menor - 1e-6)
                {
                    menor = largo;
                    mejor = [.. orden];
                }
            }
            return mejor!;
        }
        return DosOpt(conOrigen, VecinoMasCercano(n, conOrigen, d), d);
    }

    private static IEnumerable<int[]> Permutaciones(int[] lista, int desde)
    {
        if (desde == lista.Length - 1)
        {
            yield return lista;
            yield break;
        }
        for (var i = desde; i < lista.Length; i++)
        {
            (lista[desde], lista[i]) = (lista[i], lista[desde]);
            foreach (var p in Permutaciones(lista, desde + 1)) yield return p;
            (lista[desde], lista[i]) = (lista[i], lista[desde]);
        }
    }

    private static int[] VecinoMasCercano(int n, bool conOrigen, Func<int, int, double> d)
    {
        // Sin ubicación, se prueba a empezar en cada parada y se queda el más corto
        var inicios = conOrigen ? [Origen] : Enumerable.Range(0, n).ToArray();
        int[]? mejor = null;
        foreach (var inicio in inicios)
        {
            var pendientes = Enumerable.Range(0, n).Where(i => i != inicio).ToList();
            var ruta = inicio == Origen ? new List<int>() : [inicio];
            var aqui = inicio;
            while (pendientes.Count > 0)
            {
                var desde = aqui;
                var siguiente = pendientes.MinBy(p => d(desde, p));
                ruta.Add(siguiente);
                pendientes.Remove(siguiente);
                aqui = siguiente;
            }
            if (mejor is null || Largo(conOrigen, ruta, d) < Largo(conOrigen, mejor, d)) mejor = [.. ruta];
        }
        return mejor!;
    }

    /// <summary>Invierte tramos del camino mientras eso lo acorte.</summary>
    private static int[] DosOpt(bool conOrigen, int[] ruta, Func<int, int, double> d)
    {
        var mejoro = true;
        while (mejoro)
        {
            mejoro = false;
            for (var i = 0; i < ruta.Length - 1; i++)
            for (var j = i + 1; j < ruta.Length; j++)
            {
                var prueba = (int[])ruta.Clone();
                Array.Reverse(prueba, i, j - i + 1);
                if (Largo(conOrigen, prueba, d) < Largo(conOrigen, ruta, d) - 1e-6)
                {
                    ruta = prueba;
                    mejoro = true;
                }
            }
        }
        return ruta;
    }

    private static List<FarmaciaCandidata> Mejorar(
        Coordenada? origen, List<FarmaciaCandidata> ruta, IReadOnlyList<FarmaciaCandidata> candidatas,
        HashSet<Guid> universo)
    {
        for (var pasada = 0; pasada < PasadasDeMejora; pasada++)
        {
            var cambio = false;
            for (var i = 0; i < ruta.Count; i++)
            {
                var otras = ruta.Where((_, k) => k != i).SelectMany(r => r.Productos).ToHashSet();
                var solo = universo.Where(p => !otras.Contains(p)).ToList();
                if (solo.Count == 0)
                {
                    // Un cambio anterior trajo lo que esta aportaba: sobra
                    ruta = OrdenarEnLineaRecta(origen, ruta.Where((_, k) => k != i).ToList());
                    cambio = true;
                    break;
                }
                var actual = LargoEnLineaRecta(origen, ruta);
                foreach (var c in candidatas)
                {
                    if (ruta.Contains(c) || !solo.All(c.Productos.Contains)) continue;
                    var prueba = new List<FarmaciaCandidata>(ruta) { [i] = c };
                    if (LargoEnLineaRecta(origen, prueba) < actual - 1e-6)
                    {
                        ruta = OrdenarEnLineaRecta(origen, prueba);
                        cambio = true;
                        break;
                    }
                }
            }
            if (!cambio) break;
        }
        return ruta;
    }

    private static double LargoEnLineaRecta(Coordenada? origen, List<FarmaciaCandidata> ruta) =>
        Largo(origen is not null, Enumerable.Range(0, ruta.Count).ToArray(), LineaRecta(origen, ruta));

    /// <summary>Largo de recorrer las paradas en ese orden, desde la ubicación si la hay.</summary>
    private static double Largo(bool conOrigen, IReadOnlyList<int> orden, Func<int, int, double> d)
    {
        var total = 0d;
        var aqui = conOrigen ? Origen : (int?)null;
        foreach (var p in orden)
        {
            if (aqui is { } a) total += d(a, p);
            aqui = p;
        }
        return total;
    }

    /// <summary>Las paradas en el orden de la ruta; <paramref name="d"/> recibe posiciones en la ruta.</summary>
    private static PlanRecorrido Armar(bool conOrigen, List<FarmaciaCandidata> ruta, Func<int, int, double> d)
    {
        var comprado = new HashSet<Guid>();
        var paradas = new List<ParadaPlanificada>();
        var aqui = conOrigen ? Origen : (int?)null;
        var total = 0d;
        for (var i = 0; i < ruta.Count; i++)
        {
            double? tramo = aqui is { } a ? d(a, i) : null;
            total += tramo ?? 0;
            var compra = ruta[i].Productos.Where(comprado.Add).ToList();
            paradas.Add(new ParadaPlanificada(ruta[i].FarmaciaId, tramo, compra));
            aqui = i;
        }
        return new PlanRecorrido(paradas, total);
    }
}
