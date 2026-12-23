using Abasto.Application.Common.Abstractions;
using System.Net;
using System.Text;
using Abasto.Application.Features.Catalogo;
using Abasto.Infrastructure.Rutas;
using Microsoft.Extensions.Logging.Abstractions;

namespace Abasto.UnitTests;

public class PlanificadorRecorridoTests
{
    private static readonly Guid[] M = Enumerable.Range(0, 12).Select(_ => Guid.NewGuid()).ToArray();

    /// <summary>Un punto sobre la misma latitud: cada 0,01 de longitud son poco más de 1 km.</summary>
    private static Coordenada En(double x) => new(23.10, -82.40 + x / 100);

    private static FarmaciaCandidata F(double x, params int[] medicamentos) =>
        new(Guid.NewGuid(), En(x), medicamentos.Select(i => M[i]).ToHashSet());

    [Fact]
    public void Si_una_farmacia_lo_tiene_todo_va_a_la_mas_cercana_de_las_completas()
    {
        var lejos = F(9, 0, 1, 2);
        var cerca = F(2, 0, 1, 2);
        var parcial = F(0.1, 0, 1);

        var plan = PlanificadorRecorrido.Planificar(En(0), [lejos, parcial, cerca]);

        var parada = Assert.Single(plan.Paradas);
        Assert.Equal(cerca.FarmaciaId, parada.FarmaciaId);
        Assert.Equal(3, parada.Compra.Count);
        Assert.Equal(En(0).MetrosHasta(En(2)), plan.DistanciaTotalMetros, 3);
    }

    [Fact]
    public void Prefiere_menos_paradas_aunque_alguna_quede_mas_lejos()
    {
        var dos = F(5, 0, 1);
        var soloA = F(1, 0);
        var soloB = F(1.5, 1);
        var otro = F(2, 2);

        var plan = PlanificadorRecorrido.Planificar(En(0), [soloA, soloB, dos, otro]);

        Assert.Equal([otro.FarmaciaId, dos.FarmaciaId], plan.Paradas.Select(p => p.FarmaciaId));
    }

    [Fact]
    public void Quita_la_parada_que_ya_cubren_las_demas()
    {
        // La voraz toma primero la de cuatro y luego necesita las otras dos, que juntas ya tienen todo
        var cuatro = F(1, 0, 1, 2, 3);
        var a = F(2, 0, 1, 4);
        var b = F(3, 2, 3, 5);

        var plan = PlanificadorRecorrido.Planificar(En(0), [cuatro, a, b]);

        Assert.Equal([a.FarmaciaId, b.FarmaciaId], plan.Paradas.Select(p => p.FarmaciaId));
    }

    [Fact]
    public void Ordena_las_paradas_por_el_camino_mas_corto_y_no_repite_compras()
    {
        var tres = F(3, 2, 0);
        var una = F(1, 0, 3);
        var dos = F(2, 1);

        var plan = PlanificadorRecorrido.Planificar(En(0), [tres, una, dos]);

        Assert.Equal([una.FarmaciaId, dos.FarmaciaId, tres.FarmaciaId], plan.Paradas.Select(p => p.FarmaciaId));
        Assert.Equal(new[] { M[0], M[3] }.Order(), plan.Paradas[0].Compra.Order());
        Assert.Equal([M[2]], plan.Paradas[2].Compra);
        Assert.Equal(En(0).MetrosHasta(En(3)), plan.DistanciaTotalMetros, 3);
    }

    [Fact]
    public void Cambia_una_parada_por_otra_que_aporte_lo_mismo_y_acorte_el_camino()
    {
        // La voraz toma la de atrás por estar más cerca, pero con la del medio el camino total es más corto
        var ida = F(4, 0);
        var atras = F(-1.5, 1);
        var medio = F(2, 1);

        var plan = PlanificadorRecorrido.Planificar(En(0), [ida, atras, medio]);

        Assert.Equal([medio.FarmaciaId, ida.FarmaciaId], plan.Paradas.Select(p => p.FarmaciaId));
    }

    [Fact]
    public void Sin_ubicacion_empieza_en_un_extremo_y_el_primer_tramo_no_tiene_distancia()
    {
        var a = F(5, 0);
        var b = F(1, 1);
        var c = F(3, 2);

        var plan = PlanificadorRecorrido.Planificar(null, [a, b, c]);

        var orden = plan.Paradas.Select(p => p.FarmaciaId).ToArray();
        Assert.True(orden.SequenceEqual([b.FarmaciaId, c.FarmaciaId, a.FarmaciaId])
            || orden.SequenceEqual([a.FarmaciaId, c.FarmaciaId, b.FarmaciaId]));
        Assert.Null(plan.Paradas[0].DistanciaDesdeAnteriorMetros);
        Assert.Equal(En(1).MetrosHasta(En(5)), plan.DistanciaTotalMetros, 3);
    }

    [Fact]
    public void Con_muchas_paradas_tambien_sale_un_camino_sin_vueltas()
    {
        var farmacias = Enumerable.Range(0, 12).Select(i => F(i + 1, i)).OrderBy(_ => Guid.NewGuid()).ToList();

        var plan = PlanificadorRecorrido.Planificar(En(0), farmacias);

        Assert.Equal(12, plan.Paradas.Count);
        Assert.Equal(En(0).MetrosHasta(En(12)), plan.DistanciaTotalMetros, 1);
        Assert.Equal(M, plan.Paradas.Select(p => p.Compra.Single()));
    }

    [Fact]
    public void Sin_farmacias_no_hay_recorrido()
    {
        var plan = PlanificadorRecorrido.Planificar(En(0), []);

        Assert.Empty(plan.Paradas);
        Assert.Equal(0, plan.DistanciaTotalMetros);
    }
}

public class ReordenarRecorridoTests
{
    private static readonly Guid A = Guid.NewGuid(), B = Guid.NewGuid();

    [Fact]
    public void Con_las_distancias_de_las_calles_cambia_el_orden_y_los_tramos()
    {
        var cerca = new FarmaciaCandidata(Guid.NewGuid(), new Coordenada(23.10, -82.39), new HashSet<Guid> { A });
        var lejos = new FarmaciaCandidata(Guid.NewGuid(), new Coordenada(23.10, -82.38), new HashSet<Guid> { A, B });
        // Fila 0: la ubicación. Por las calles, ir primero a la lejana y volver es más corto que al revés
        double?[][] matriz =
        [
            [0, 3000, 1200],
            [3000, 0, 900],
            [1200, 900, 0],
        ];

        var plan = PlanificadorRecorrido.Reordenar(new Coordenada(23.10, -82.40), [cerca, lejos], matriz);

        Assert.Equal([lejos.FarmaciaId, cerca.FarmaciaId], plan.Paradas.Select(p => p.FarmaciaId));
        Assert.Equal([1200d, 900d], plan.Paradas.Select(p => p.DistanciaDesdeAnteriorMetros!.Value));
        Assert.Equal(2100, plan.DistanciaTotalMetros);
        Assert.Empty(plan.Paradas[1].Compra);
    }

    [Fact]
    public void Sin_camino_entre_dos_puntos_estima_con_la_linea_recta()
    {
        var a = new FarmaciaCandidata(Guid.NewGuid(), new Coordenada(23.10, -82.40), new HashSet<Guid> { A });
        var b = new FarmaciaCandidata(Guid.NewGuid(), new Coordenada(23.10, -82.39), new HashSet<Guid> { B });

        var plan = PlanificadorRecorrido.Reordenar(null, [a, b], [[0, null], [null, 0]]);

        Assert.Null(plan.Paradas[0].DistanciaDesdeAnteriorMetros);
        Assert.Equal(a.Ubicacion.MetrosHasta(b.Ubicacion) * 1.4, plan.DistanciaTotalMetros, 3);
    }
}

public class ServicioRutasOsrmTests
{
    private sealed class ServidorFalso(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        public List<string> Pedidas { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage peticion, CancellationToken ct)
        {
            Pedidas.Add(peticion.RequestUri!.PathAndQuery);
            return Task.FromResult(responder(peticion));
        }
    }

    private static (ServicioRutasOsrm, ServidorFalso) Servicio(Func<HttpRequestMessage, HttpResponseMessage> responder)
    {
        var servidor = new ServidorFalso(responder);
        var http = new HttpClient(servidor) { BaseAddress = new Uri("http://rutas/") };
        return (new ServicioRutasOsrm(http, NullLogger<ServicioRutasOsrm>.Instance), servidor);
    }

    private static HttpResponseMessage Json(string cuerpo, HttpStatusCode estado = HttpStatusCode.OK) =>
        new(estado) { Content = new StringContent(cuerpo, Encoding.UTF8, "application/json") };

    private static readonly Coordenada[] Puntos = [new(23.13, -82.38), new(23.137, -82.364)];

    [Fact]
    public async Task Pide_el_camino_a_pie_con_longitud_primero_y_lee_tramos_y_trazado()
    {
        var (rutas, servidor) = Servicio(_ => Json("""
            {"code":"Ok","routes":[{"geometry":{"coordinates":[[-82.38,23.13],[-82.37,23.134],[-82.364,23.137]]},
              "legs":[{"distance":2186.4,"duration":1584.3}]}]}
            """));

        var camino = await rutas.CaminoAsync(Puntos, default);

        Assert.Equal("/route/v1/foot/-82.38,23.13;-82.364,23.137?overview=full&geometries=geojson&steps=false",
            servidor.Pedidas.Single());
        Assert.NotNull(camino);
        Assert.Equal(new Coordenada(23.134, -82.37), camino.Linea[1]);
        Assert.Equal(new TramoCalles(2186.4, 1584.3), camino.Tramos.Single());
    }

    [Fact]
    public async Task Lee_la_matriz_de_distancias()
    {
        var (rutas, _) = Servicio(_ => Json("""{"code":"Ok","distances":[[0,2186.4],[2190.1,null]]}"""));

        var matriz = await rutas.DistanciasAsync(Puntos, default);

        Assert.NotNull(matriz);
        Assert.Equal(2190.1, matriz[1][0]);
        Assert.Null(matriz[1][1]);
    }

    [Fact]
    public async Task Si_el_motor_falla_o_no_hay_camino_devuelve_null()
    {
        var (sinCamino, _) = Servicio(_ => Json("""{"code":"NoRoute","message":"Impossible route"}""", HttpStatusCode.BadRequest));
        Assert.Null(await sinCamino.CaminoAsync(Puntos, default));

        var (caido, _) = Servicio(_ => throw new HttpRequestException("Conexión rechazada"));
        Assert.Null(await caido.DistanciasAsync(Puntos, default));
        Assert.False(await caido.EstaDisponibleAsync(default));

        var (error, _) = Servicio(_ => new HttpResponseMessage(HttpStatusCode.InternalServerError));
        Assert.Null(await error.CaminoAsync(Puntos, default));
    }
}
