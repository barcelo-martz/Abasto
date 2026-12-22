using System.IO.Compression;
using System.Text;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Security;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Infrastructure.Persistence.Seed;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.IntegrationTests;

[Collection(BaseDatosColeccion.Nombre)]
public class ImportacionExistenciasTests(BaseDatosFixture bd)
{
    private static readonly DateTimeOffset Ahora = new(2026, 12, 1, 15, 0, 0, TimeSpan.Zero);

    private sealed record Escenario(
        string S, UsuarioFalso Usuario, Guid FarmaciaId, Guid OtraFarmaciaId, string ConLote, string SinInventario,
        string Inactivo, Guid InventarioId, Guid LoteId);

    /// <summary>Una farmacia con un producto en existencia (lote L1, 10 unidades) y otro que aún no tiene.</summary>
    private async Task<Escenario> Preparar()
    {
        var s = "x" + Guid.NewGuid().ToString("N")[..7];
        await using var db = bd.CrearContexto();

        Farmacia Nueva(string sufijo) => new()
        {
            Codigo = $"F-{s}{sufijo}",
            Nombre = $"Farmacia {s}{sufijo}",
            Direccion = "Calle 1",
            MunicipioId = TerritorioSeed.Municipios()[0].Id,
            Ubicacion = new Point(-82.38, 23.13) { SRID = 4326 },
            TipoPropiedad = TipoPropiedadFarmacia.Estatal,
            Estado = EstadoUnidad.Activa,
        };
        var farmacia = Nueva("a");
        var otra = Nueva("b");
        var categoria = new Categoria { Nombre = $"Categoría {s}", TipoProducto = TipoProducto.Medicamento };
        Producto Producto(string sufijo, bool activo = true) => new()
        {
            Codigo = $"P-{s}{sufijo}".ToUpperInvariant(),
            Nombre = $"Producto {s}{sufijo}",
            Tipo = TipoProducto.Medicamento,
            Categoria = categoria,
            Activo = activo,
        };
        var conLote = Producto("a");
        var sinInventario = Producto("b");
        var inactivo = Producto("c", activo: false);
        var usuario = new Usuario
        {
            Correo = $"importa-{s}@abasto.cu",
            ContrasenaHash = "x",
            Nombres = "Rosa",
            Apellidos = "Pérez",
            Rol = RolUsuario.PersonalFarmacia,
            Estado = EstadoUsuario.Activo,
            FarmaciaId = farmacia.Id,
        };
        var inventario = new Inventario
        {
            FarmaciaId = farmacia.Id,
            Producto = conLote,
            Cantidad = 10,
            PrecioUnitario = 4,
            Minimo = 5,
            UltimaActualizacionEn = Ahora.UtcDateTime.AddDays(-10),
            NivelConfianza = NivelConfianza.Desactualizada,
        };
        var lote = new LoteInventario
        {
            InventarioId = inventario.Id,
            Codigo = "L1",
            FechaVencimiento = new DateOnly(2027, 6, 30),
            Cantidad = 10,
        };
        db.AddRange(farmacia, otra, categoria, conLote, sinInventario, inactivo, usuario, inventario, lote);
        await db.SaveChangesAsync();

        return new Escenario(
            s, new UsuarioFalso { Id = usuario.Id, Rol = RolUsuario.PersonalFarmacia, FarmaciaId = farmacia.Id },
            farmacia.Id, otra.Id, conLote.Codigo, sinInventario.Codigo, inactivo.Codigo, inventario.Id, lote.Id);
    }

    private async Task<ResultadoImportacionDto> Importar(
        Escenario e, string nombre, byte[] contenido, bool aplicar, Guid? farmaciaId = null)
    {
        var comando = new ImportarExistenciasCommand(
            Unidad.Farmacia(farmaciaId ?? e.FarmaciaId), nombre, new MemoryStream(contenido), aplicar);
        await new ImportarExistenciasValidator().ValidateAndThrowAsync(comando);
        await using var db = bd.CrearContexto();
        return await new ImportarExistenciasHandler(
            db, new AlcanceService(e.Usuario, db), e.Usuario, new RelojFijo(Ahora)).Handle(comando, default);
    }

    private static byte[] Csv(params string[] lineas) => Encoding.UTF8.GetBytes(string.Join("\r\n", lineas));

    /// <summary>Lo esencial de un .xlsx: textos compartidos, texto en línea y una fecha guardada como número.</summary>
    private static byte[] Xlsx(IReadOnlyList<string> compartidos, string filas)
    {
        const string ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        using var memoria = new MemoryStream();
        using (var zip = new ZipArchive(memoria, ZipArchiveMode.Create, leaveOpen: true))
        {
            void Escribir(string ruta, string xml)
            {
                using var escritor = new StreamWriter(zip.CreateEntry(ruta).Open(), new UTF8Encoding(false));
                escritor.Write(xml);
            }

            Escribir("xl/workbook.xml",
                $"""<workbook xmlns="{ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Existencias" sheetId="1" r:id="rId1"/></sheets></workbook>""");
            Escribir("xl/_rels/workbook.xml.rels",
                """<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="worksheet" Target="worksheets/hoja.xml"/></Relationships>""");
            Escribir("xl/sharedStrings.xml",
                $"""<sst xmlns="{ns}">{string.Concat(compartidos.Select(t => $"<si><t>{t}</t></si>"))}</sst>""");
            Escribir("xl/worksheets/hoja.xml", $"""<worksheet xmlns="{ns}"><sheetData>{filas}</sheetData></worksheet>""");
        }
        return memoria.ToArray();
    }

    [Fact]
    public async Task La_vista_previa_muestra_los_cambios_y_las_rechazadas_sin_guardar_nada()
    {
        var e = await Preparar();
        var archivo = Csv(
            "codigo,lote,vencimiento,cantidad,precio",
            $"{e.ConLote},L1,,7,",
            $"{e.ConLote},L2,31/12/2027,5,",
            $"{e.SinInventario},N1,2027-03-15,20,12.50",
            "P-NOEXISTE,L1,,3,",
            $"{e.Inactivo},L1,31/12/2027,3,1",
            $"{e.ConLote},L3,,4,",
            $"{e.ConLote},L4,01/11/2026,4,",
            $"{e.ConLote},L1,,8,",
            $"{e.ConLote},L5,31/12/2027,muchas,",
            $"{e.ConLote},L6,31/12/2027,-3,",
            "",
            $"{e.SinInventario},N2,31/12/2027,2,",
            $"{e.Inactivo},,,,");

        var vista = await Importar(e, "existencias.csv", archivo, aplicar: false);

        Assert.Null(vista.ImportacionId);
        Assert.False(vista.Aplicada);
        Assert.Equal(11, vista.TotalFilas);
        Assert.Equal(4, vista.FilasValidas);
        Assert.Equal(0, vista.SinCambios);
        Assert.Collection(vista.Cambios,
            c => Assert.Equal((2, 10m, 7m, false, false), (c.Fila, c.Anterior, c.Nueva, c.LoteNuevo, c.ProductoNuevo)),
            c => Assert.Equal((3, 0m, 5m, true, false), (c.Fila, c.Anterior, c.Nueva, c.LoteNuevo, c.ProductoNuevo)),
            c => Assert.Equal((4, 0m, 20m, true, true), (c.Fila, c.Anterior, c.Nueva, c.LoteNuevo, c.ProductoNuevo)),
            c => Assert.Equal((13, 0m, 2m, true, true), (c.Fila, c.Anterior, c.Nueva, c.LoteNuevo, c.ProductoNuevo)));

        var causas = vista.Rechazadas.ToDictionary(r => r.Fila, r => r.Causa);
        Assert.Equal([5, 6, 7, 8, 9, 10, 11], causas.Keys.Order());
        Assert.Contains("P-NOEXISTE", causas[5]);
        Assert.Contains("ningún producto activo", causas[6]);
        Assert.Contains("fecha de vencimiento", causas[7]);
        Assert.Contains("vencido", causas[8]);
        Assert.Contains("fila 2", causas[9]);
        Assert.Contains("no es un número", causas[10]);
        Assert.Contains("negativa", causas[11]);

        await using var db = bd.CrearContexto();
        Assert.Equal(10, (await db.LotesInventario.SingleAsync(l => l.Id == e.LoteId)).Cantidad);
        Assert.False(await db.ImportacionesInventario.AnyAsync(i => i.FarmaciaId == e.FarmaciaId));
        Assert.False(await db.Inventarios.AnyAsync(i => i.FarmaciaId == e.FarmaciaId && i.Producto.Codigo == e.SinInventario));
    }

    [Fact]
    public async Task Aplicar_ajusta_los_lotes_añade_productos_y_guarda_las_rechazadas()
    {
        var e = await Preparar();
        var archivo = Csv(
            "Código;Lote;Fecha de vencimiento;Cantidad;Precio;Ubicación",
            $"{e.ConLote};l1;;12,5;;Estante C-02",
            $"{e.SinInventario};N1;15/03/2027;20;12,50;",
            "P-NOEXISTE;L1;;3;;");

        var resultado = await Importar(e, "conteo.csv", archivo, aplicar: true);

        Assert.True(resultado.Aplicada);
        Assert.NotNull(resultado.ImportacionId);
        Assert.Equal(2, resultado.FilasValidas);
        Assert.Single(resultado.Rechazadas);

        await using var db = bd.CrearContexto();
        var inventario = await db.Inventarios.Include(i => i.Lotes).SingleAsync(i => i.Id == e.InventarioId);
        Assert.Equal(12.5m, inventario.Cantidad);
        Assert.Equal("Estante C-02", inventario.Ubicacion);
        Assert.Equal(OrigenDato.Archivo, inventario.OrigenDato);
        Assert.Equal(NivelConfianza.Verificada, inventario.NivelConfianza);
        Assert.Equal(Ahora.UtcDateTime, inventario.UltimaActualizacionEn);

        var ajuste = await db.MovimientosInventario.SingleAsync(m => m.InventarioId == e.InventarioId);
        Assert.Equal((TipoMovimiento.AjustePositivo, 2.5m), (ajuste.Tipo, ajuste.Cantidad));
        Assert.Equal(OrigenDato.Archivo, ajuste.OrigenDato);
        Assert.Equal(TipoReferenciaMovimiento.Importacion, ajuste.ReferenciaTipo);
        Assert.Equal(resultado.ImportacionId, ajuste.ReferenciaId);
        Assert.Contains("conteo.csv", ajuste.Motivo);

        var nuevo = await db.Inventarios.Include(i => i.Lotes)
            .SingleAsync(i => i.FarmaciaId == e.FarmaciaId && i.Producto.Codigo == e.SinInventario);
        Assert.Equal((20m, 12.5m), (nuevo.Cantidad, nuevo.PrecioUnitario));
        Assert.Equal(new DateOnly(2027, 3, 15), Assert.Single(nuevo.Lotes).FechaVencimiento);
        Assert.Equal(TipoMovimiento.CargaInicial,
            (await db.MovimientosInventario.SingleAsync(m => m.InventarioId == nuevo.Id)).Tipo);

        var importacion = await db.ImportacionesInventario.SingleAsync(i => i.Id == resultado.ImportacionId);
        Assert.Equal((EstadoImportacion.Aplicada, FormatoArchivo.Csv), (importacion.Estado, importacion.Formato));
        Assert.Equal((3, 2, 1), (importacion.TotalFilas, importacion.FilasValidas, importacion.FilasConError));

        var historial = await new ListarImportacionesHandler(db, new AlcanceService(e.Usuario, db))
            .Handle(new ListarImportacionesQuery(Unidad.Farmacia(e.FarmaciaId)), default);
        var registro = Assert.Single(historial);
        Assert.Equal("Rosa Pérez", registro.Usuario);
        Assert.Equal(4, Assert.Single(registro.Rechazadas).Fila);
    }

    [Fact]
    public async Task Rechaza_un_lote_conocido_con_otra_fecha_de_vencimiento()
    {
        var e = await Preparar();

        var resultado = await Importar(
            e, "fecha.csv", Csv("codigo,lote,vencimiento,cantidad", $"{e.ConLote},L1,30/07/2027,7"), aplicar: true);

        Assert.False(resultado.Aplicada);
        Assert.Contains("30/06/2027", Assert.Single(resultado.Rechazadas).Causa);
        await using var db = bd.CrearContexto();
        Assert.Equal(EstadoImportacion.ConErrores,
            (await db.ImportacionesInventario.SingleAsync(i => i.Id == resultado.ImportacionId)).Estado);
        Assert.Equal(10, (await db.LotesInventario.SingleAsync(l => l.Id == e.LoteId)).Cantidad);
    }

    [Fact]
    public async Task Una_fila_que_coincide_renueva_la_fecha_sin_movimientos()
    {
        var e = await Preparar();

        var resultado = await Importar(e, "igual.csv", Csv("codigo,lote,cantidad", $"{e.ConLote},L1,10"), aplicar: true);

        Assert.Equal((1, 1, 0), (resultado.FilasValidas, resultado.SinCambios, resultado.Cambios.Count));
        await using var db = bd.CrearContexto();
        Assert.False(await db.MovimientosInventario.AnyAsync(m => m.InventarioId == e.InventarioId));
        var inventario = await db.Inventarios.SingleAsync(i => i.Id == e.InventarioId);
        Assert.Equal(Ahora.UtcDateTime, inventario.UltimaActualizacionEn);
        Assert.Equal(NivelConfianza.Verificada, inventario.NivelConfianza);
    }

    [Fact]
    public async Task Lee_un_libro_de_Excel_con_fechas_numericas()
    {
        var e = await Preparar();
        var libro = Xlsx(
            ["codigo", "lote", "vencimiento", "cantidad", e.SinInventario],
            """<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="inlineStr"><is><t>precio</t></is></c></row>"""
            + $"""<row r="3"><c r="A3" t="inlineStr"><is><t>{e.ConLote}</t></is></c><c r="B3" t="inlineStr"><is><t>L1</t></is></c><c r="D3"><v>3</v></c></row>"""
            // 46387 es el 31/12/2026 en el calendario de Excel
            + """<row r="4"><c r="A4" t="s"><v>4</v></c><c r="B4" t="inlineStr"><is><t>X9</t></is></c><c r="C4"><v>46387</v></c><c r="D4"><v>6.0000000000000009</v></c><c r="E4"><v>2.5</v></c></row>""");

        var resultado = await Importar(e, "existencias.xlsx", libro, aplicar: true);

        Assert.Empty(resultado.Rechazadas);
        Assert.Equal([3, 4], resultado.Cambios.Select(c => c.Fila));
        await using var db = bd.CrearContexto();
        Assert.Equal(3, (await db.LotesInventario.SingleAsync(l => l.Id == e.LoteId)).Cantidad);
        var lote = await db.LotesInventario.SingleAsync(
            l => l.Codigo == "X9" && l.Inventario.FarmaciaId == e.FarmaciaId);
        Assert.Equal((6m, new DateOnly(2026, 12, 31)), (lote.Cantidad, lote.FechaVencimiento));
        Assert.Equal(FormatoArchivo.Xlsx, (await db.ImportacionesInventario.SingleAsync(
            i => i.Id == resultado.ImportacionId)).Formato);
    }

    [Fact]
    public async Task Lee_un_CSV_guardado_en_ANSI()
    {
        var e = await Preparar();
        var archivo = Encoding.Latin1.GetBytes($"Código;Lote;Cantidad;Ubicación\r\n{e.ConLote};L1;4;Almacén 2\r\n");

        var resultado = await Importar(e, "ansi.csv", archivo, aplicar: true);

        Assert.Empty(resultado.Rechazadas);
        await using var db = bd.CrearContexto();
        Assert.Equal("Almacén 2", (await db.Inventarios.SingleAsync(i => i.Id == e.InventarioId)).Ubicacion);
    }

    [Theory]
    [InlineData("producto,cantidad\nP-1,3", "lote")]
    [InlineData("codigo,lote,cantidad", "no tiene filas")]
    [InlineData("", "vacío")]
    public async Task Rechaza_un_archivo_sin_el_formato_esperado(string contenido, string mensaje)
    {
        var e = await Preparar();

        var error = await Assert.ThrowsAsync<ValidationException>(
            () => Importar(e, "malo.csv", Encoding.UTF8.GetBytes(contenido), aplicar: true));

        var falla = Assert.Single(error.Errors);
        Assert.Equal("archivo", falla.PropertyName);
        Assert.Contains(mensaje, falla.ErrorMessage);
    }

    [Fact]
    public async Task Rechaza_un_libro_dañado_y_otros_formatos()
    {
        var e = await Preparar();

        var dañado = await Assert.ThrowsAsync<ValidationException>(
            () => Importar(e, "roto.xlsx", Encoding.UTF8.GetBytes("no es un zip"), aplicar: false));
        Assert.Contains("Excel", Assert.Single(dañado.Errors).ErrorMessage);

        var otro = await Assert.ThrowsAsync<ValidationException>(
            () => Importar(e, "existencias.pdf", Csv("codigo,lote,cantidad"), aplicar: false));
        Assert.Contains(".csv o .xlsx", Assert.Single(otro.Errors).ErrorMessage);
    }

    [Fact]
    public async Task No_carga_existencias_de_otra_farmacia()
    {
        var e = await Preparar();

        await Assert.ThrowsAsync<ProhibidoException>(() => Importar(
            e, "otra.csv", Csv("codigo,lote,cantidad", $"{e.ConLote},L1,3"), aplicar: true, e.OtraFarmaciaId));
    }
}
