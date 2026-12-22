using Abasto.Application.Common.Excepciones;
using Abasto.Application.Features.Catalogo;
using Abasto.Application.Features.Cuenta;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class ListasTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Hoy = new(2026, 12, 1);
    private static readonly Guid Municipio = TerritorioSeed.Municipios()[14].Id;
    private static readonly Guid Otro = TerritorioSeed.Municipios()[13].Id;

    private sealed record Escenario(
        Guid[] Productos, Guid Todas, Guid Dos, Guid Una, Guid Cerrada, Guid Lejana, UsuarioFalso Ciudadano);

    /// <summary>
    /// Tres medicamentos. En el municipio: una farmacia con los tres, otra con dos (y el tercero solo vencido), otra
    /// con uno y otra cerrada con los tres. En otro municipio, una con los tres.
    /// </summary>
    private async Task<Escenario> Preparar()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();
        var categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento };
        var productos = Enumerable.Range(1, 3).Select(n => new Producto
        {
            Codigo = $"P-{s}{n}",
            Nombre = $"Producto {s}{n}",
            Tipo = TipoProducto.Medicamento,
            Categoria = categoria,
            Activo = true,
        }).ToArray();
        Farmacia Farmacia(string sufijo, Guid municipio, double lng, EstadoUnidad estado = EstadoUnidad.Activa) => new()
        {
            Codigo = $"F-{s}{sufijo}",
            Nombre = $"Farmacia {s}{sufijo}",
            Direccion = "Calle 1",
            MunicipioId = municipio,
            Ubicacion = new Point(lng, 23.10) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = estado,
        };
        // La de dos está más cerca del punto de consulta que la de tres
        var todas = Farmacia("a", Municipio, -82.30);
        var dos = Farmacia("b", Municipio, -82.40);
        var una = Farmacia("c", Municipio, -82.41);
        var cerrada = Farmacia("d", Municipio, -82.40, EstadoUnidad.CerradaTemporalmente);
        var lejana = Farmacia("e", Otro, -82.40);
        Inventario Hay(Farmacia f, Producto p, int dias = 300) => new()
        {
            FarmaciaId = f.Id,
            ProductoId = p.Id,
            Cantidad = 10,
            UltimaActualizacionEn = Ahora.UtcDateTime,
            Lotes = [new LoteInventario { Codigo = "L", Cantidad = 10, FechaVencimiento = Hoy.AddDays(dias) }],
        };
        var ciudadano = new Usuario
        {
            Correo = $"ciudadano-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Elena",
            Apellidos = "Ruiz",
            Rol = RolUsuario.Ciudadano,
            Estado = EstadoUsuario.Activo,
        };
        db.AddRange(categoria, todas, dos, una, cerrada, lejana, ciudadano);
        db.AddRange(productos);
        db.AddRange(
            Hay(todas, productos[0]), Hay(todas, productos[1]), Hay(todas, productos[2]),
            Hay(dos, productos[0]), Hay(dos, productos[1]), Hay(dos, productos[2], dias: -1),
            Hay(una, productos[2]),
            Hay(cerrada, productos[0]), Hay(cerrada, productos[1]), Hay(cerrada, productos[2]),
            Hay(lejana, productos[0]), Hay(lejana, productos[1]), Hay(lejana, productos[2]));
        await db.SaveChangesAsync();
        return new Escenario(productos.Select(p => p.Id).ToArray(), todas.Id, dos.Id, una.Id, cerrada.Id, lejana.Id,
            new UsuarioFalso { Id = ciudadano.Id, Rol = RolUsuario.Ciudadano });
    }

    private async Task<CoberturaListaDto> Cobertura(CoberturaListaRequest datos)
    {
        var consulta = new CoberturaListaQuery(datos);
        await new CoberturaListaValidator().ValidateAndThrowAsync(consulta);
        await using var db = bd.CrearContexto();
        return await new CoberturaListaHandler(db, new RelojFijo(Ahora)).Handle(consulta, default);
    }

    [Fact]
    public async Task Con_tres_medicamentos_ordena_las_farmacias_por_cuantos_tienen()
    {
        var e = await Preparar();

        var resultado = await Cobertura(new CoberturaListaRequest(e.Productos, Municipio));

        // La cerrada y la de otro municipio no cuentan; el lote vencido tampoco
        Assert.Equal([(e.Todas, 3), (e.Dos, 2), (e.Una, 1)],
            resultado.Farmacias.Select(f => (f.FarmaciaId, f.Cubre)));
        Assert.Equal(3, resultado.TotalFarmacias);
        Assert.Equal(e.Productos, resultado.Productos.Select(p => p.ProductoId));
        Assert.Equal([2, 2, 2], resultado.Productos.Select(p => p.FarmaciasConExistencia));
        Assert.DoesNotContain(resultado.Farmacias.Single(f => f.FarmaciaId == e.Dos).Productos,
            p => p.ProductoId == e.Productos[2]);
    }

    [Fact]
    public async Task Por_cercania_va_primero_la_mas_cercana_aunque_tenga_menos()
    {
        var e = await Preparar();

        var cerca = await Cobertura(new CoberturaListaRequest(e.Productos, Municipio, 23.10, -82.40, OrdenLista.Distancia));
        Assert.Equal(e.Dos, cerca.Farmacias[0].FarmaciaId);
        Assert.True(cerca.Farmacias[0].DistanciaMetros < 50);

        // Por cobertura, con ubicación, la distancia solo desempata
        var completa = await Cobertura(new CoberturaListaRequest(e.Productos, Municipio, 23.10, -82.40));
        Assert.Equal(e.Todas, completa.Farmacias[0].FarmaciaId);
    }

    [Fact]
    public async Task Las_consultas_sin_sentido_se_rechazan()
    {
        await Assert.ThrowsAsync<ValidationException>(() => Cobertura(new CoberturaListaRequest([])));
        await Assert.ThrowsAsync<ValidationException>(() =>
            Cobertura(new CoberturaListaRequest(Enumerable.Range(0, 16).Select(_ => Guid.NewGuid()).ToList())));
        await Assert.ThrowsAsync<ValidationException>(() =>
            Cobertura(new CoberturaListaRequest([Guid.NewGuid()], Orden: OrdenLista.Distancia)));
    }

    private async Task<ListaGuardadaDto> Guardar(UsuarioFalso quien, Guid? id, string nombre, params Guid[] productos)
    {
        var comando = new GuardarListaCommand(id, new GuardarListaRequest(nombre, productos));
        await new GuardarListaValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new GuardarListaHandler(db, quien).Handle(comando, default);
    }

    private async Task<IReadOnlyList<ListaGuardadaDto>> Listas(UsuarioFalso quien)
    {
        await using var db = bd.CrearContexto();
        return await new ListarListasHandler(db, quien).Handle(new ListarListasQuery(), default);
    }

    [Fact]
    public async Task La_lista_guardada_aparece_en_la_siguiente_sesion_y_se_puede_cambiar_y_borrar()
    {
        var e = await Preparar();

        var guardada = await Guardar(e.Ciudadano, null, "  Tratamiento de mamá ", e.Productos);

        // Otra sesión es otra consulta desde cero
        var siguiente = Assert.Single(await Listas(e.Ciudadano));
        Assert.Equal((guardada.Id, "Tratamiento de mamá", 3), (siguiente.Id, siguiente.Nombre, siguiente.Productos.Count));

        var cambiada = await Guardar(e.Ciudadano, guardada.Id, "Mamá", e.Productos[0]);
        Assert.Equal(("Mamá", e.Productos[0]), (cambiada.Nombre, Assert.Single(cambiada.Productos).ProductoId));

        await using (var db = bd.CrearContexto())
            await new BorrarListaHandler(db, e.Ciudadano).Handle(new BorrarListaCommand(guardada.Id), default);
        Assert.Empty(await Listas(e.Ciudadano));
    }

    [Fact]
    public async Task Nadie_ve_ni_cambia_listas_ajenas_ni_guarda_medicamentos_que_no_existen()
    {
        var e = await Preparar();
        var guardada = await Guardar(e.Ciudadano, null, "Mía", e.Productos);
        var otro = new UsuarioFalso { Rol = RolUsuario.Ciudadano };

        Assert.Empty(await Listas(otro));
        await Assert.ThrowsAsync<NoEncontradoException>(() => Guardar(otro, guardada.Id, "Robada", e.Productos[0]));
        await Assert.ThrowsAsync<ValidationException>(() => Guardar(e.Ciudadano, null, "Rara", Guid.NewGuid()));
        await Assert.ThrowsAsync<ValidationException>(() => Guardar(e.Ciudadano, null, " ", e.Productos));
        await Assert.ThrowsAsync<ProhibidoException>(() =>
            Guardar(new UsuarioFalso { Rol = RolUsuario.PersonalFarmacia }, null, "Personal", e.Productos));
    }
}
