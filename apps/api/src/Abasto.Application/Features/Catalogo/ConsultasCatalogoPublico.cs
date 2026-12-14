using System.Text.RegularExpressions;
using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Existencias;
using Abasto.Domain.Entities;
using Abasto.Domain.Enums;
using Abasto.Domain.Rules;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Abasto.Application.Features.Catalogo;

/// <summary>Una página de resultados con la información necesaria para navegar el catálogo.</summary>
/// <typeparam name="T">Tipo de elemento incluido en la página.</typeparam>
public sealed record PaginaDto<T>(
    IReadOnlyList<T> Items,
    int Total,
    int Pagina,
    int TamanoPagina,
    int TotalPaginas);

/// <summary>Página de productos encontrados.</summary>
/// <param name="Aproximada">Nada coincidía con lo escrito y se devuelven nombres parecidos: hay que avisarlo.</param>
public sealed record PaginaProductosDto(
    IReadOnlyList<ProductoResumenDto> Items,
    int Total,
    int Pagina,
    int TamanoPagina,
    int TotalPaginas,
    bool Aproximada);

/// <summary>Resumen de un producto incluido en los resultados de búsqueda.</summary>
public sealed record ProductoResumenDto(
    Guid Id,
    string Codigo,
    string Nombre,
    string? NombreComercial,
    TipoProducto Tipo,
    string Categoria,
    FormaFarmaceutica? FormaFarmaceutica,
    ViaAdministracion? ViaAdministracion,
    string? Concentracion,
    string? Presentacion,
    UnidadInventario UnidadInventario,
    bool RequiereReceta,
    IReadOnlyList<string> PrincipiosActivos,
    int FarmaciasConExistencia);

/// <summary>Principio activo y cantidad declarada en la ficha del producto.</summary>
public sealed record PrincipioActivoProductoDto(string Nombre, decimal? Cantidad, string? Unidad);

/// <summary>Información orientativa y advertencias de la guía de un producto.</summary>
public sealed record GuiaProductoDto(
    string ParaQueSirve,
    string? Descripcion,
    string? Advertencias,
    string? Conservacion,
    string? Fuente,
    DateTimeOffset? RevisadoEn);

/// <summary>Producto alternativo validado para la ficha del medicamento.</summary>
public sealed record AlternativaProductoDto(
    Guid Id,
    string Codigo,
    string Nombre,
    string? Concentracion,
    string? Presentacion,
    string? Motivo);

/// <summary>Ficha del producto, sus principios activos, guía y alternativas validadas.</summary>
public sealed record ProductoDetalleDto(
    ProductoResumenDto Producto,
    IReadOnlyList<PrincipioActivoProductoDto> PrincipiosActivos,
    GuiaProductoDto? Guia,
    IReadOnlyList<AlternativaProductoDto> Alternativas);

/// <summary>Existencia de un producto en una farmacia y distancia desde el punto consultado.</summary>
public sealed record DisponibilidadFarmaciaDto(
    Guid FarmaciaId,
    string CodigoFarmacia,
    string NombreFarmacia,
    TipoPropiedadFarmacia TipoPropiedad,
    string Direccion,
    Guid MunicipioId,
    string Municipio,
    string? Telefono,
    double Latitud,
    double Longitud,
    double? DistanciaMetros,
    decimal? Cantidad,
    decimal? Minimo,
    decimal? Maximo,
    EstadoDisponibilidad EstadoDisponibilidad,
    NivelConfianza NivelConfianza,
    DateTimeOffset? UltimaActualizacionEn);

/// <summary>Horario de atención de una farmacia en un día de la semana.</summary>
public sealed record HorarioFarmaciaDto(
    DiaSemana DiaSemana,
    TimeOnly? AbreA,
    TimeOnly? CierraA,
    bool Cerrado);

/// <summary>Ficha pública de una farmacia con ubicación, territorio y horarios.</summary>
public sealed record FarmaciaDetalleDto(
    Guid Id,
    string Codigo,
    string Nombre,
    string Direccion,
    string? Telefono,
    TipoPropiedadFarmacia TipoPropiedad,
    EstadoUnidad Estado,
    Guid MunicipioId,
    string Municipio,
    string Provincia,
    double Latitud,
    double Longitud,
    IReadOnlyList<HorarioFarmaciaDto> Horarios);

/// <summary>Datos públicos de una farmacia para el directorio georreferenciado.</summary>
public sealed record FarmaciaDirectorioDto(
    Guid Id,
    string Codigo,
    string Nombre,
    string Direccion,
    string? Telefono,
    TipoPropiedadFarmacia TipoPropiedad,
    EstadoUnidad Estado,
    Guid MunicipioId,
    string Municipio,
    Guid ProvinciaId,
    string Provincia,
    double Latitud,
    double Longitud,
    IReadOnlyList<HorarioFarmaciaDto> Horarios);

public sealed record BuscarFarmaciasQuery(
    string? Consulta,
    Guid? ProvinciaId,
    Guid? MunicipioId,
    TipoPropiedadFarmacia? TipoPropiedad,
    EstadoUnidad? Estado,
    bool AbiertaAhora,
    int Pagina,
    int TamanoPagina) : IRequest<PaginaDto<FarmaciaDirectorioDto>>;

public sealed class BuscarFarmaciasQueryValidator : AbstractValidator<BuscarFarmaciasQuery>
{
    public BuscarFarmaciasQueryValidator()
    {
        RuleFor(q => q.Consulta).MaximumLength(120);
        RuleFor(q => q.Pagina).GreaterThan(0);
        RuleFor(q => q.TamanoPagina).InclusiveBetween(1, 100);
    }
}

public sealed class BuscarFarmaciasHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<BuscarFarmaciasQuery, PaginaDto<FarmaciaDirectorioDto>>
{
    public async Task<PaginaDto<FarmaciaDirectorioDto>> Handle(
        BuscarFarmaciasQuery q, CancellationToken ct)
    {
        var farmacias = db.Farmacias.AsNoTracking().AsQueryable();
        if (q.ProvinciaId is { } provinciaId)
            farmacias = farmacias.Where(f => f.Municipio.ProvinciaId == provinciaId);
        if (q.MunicipioId is { } municipioId)
            farmacias = farmacias.Where(f => f.MunicipioId == municipioId);
        if (q.TipoPropiedad is { } tipoPropiedad)
            farmacias = farmacias.Where(f => f.TipoPropiedad == tipoPropiedad);
        if (q.Estado is { } estado)
            farmacias = farmacias.Where(f => f.Estado == estado);

        var consulta = q.Consulta?.Trim().ToLowerInvariant();
        if (!string.IsNullOrEmpty(consulta))
        {
            farmacias = farmacias.Where(f =>
                f.Nombre.ToLower().Contains(consulta)
                || f.Codigo.ToLower().Contains(consulta)
                || f.Direccion.ToLower().Contains(consulta)
                || f.Municipio.Nombre.ToLower().Contains(consulta));
        }

        if (q.AbiertaAhora)
        {
            var horaLocal = TimeZoneInfo.ConvertTime(
                reloj.GetUtcNow(),
                TimeZoneInfo.FindSystemTimeZoneById("America/Havana"));
            var dia = (DiaSemana)(((int)horaLocal.DayOfWeek + 6) % 7);
            var hora = TimeOnly.FromDateTime(horaLocal.DateTime);
            farmacias = farmacias.Where(f => f.Estado == EstadoUnidad.Activa && f.Horarios.Any(h =>
                h.DiaSemana == dia
                && !h.Cerrado
                && h.AbreA.HasValue
                && h.CierraA.HasValue
                && (h.AbreA <= hora && h.CierraA > hora
                    || h.CierraA < h.AbreA && (hora >= h.AbreA || hora < h.CierraA))));
        }

        var total = await farmacias.CountAsync(ct);
        var registros = await farmacias
            .OrderBy(f => f.Nombre)
            .ThenBy(f => f.Codigo)
            .Include(f => f.Municipio)
                .ThenInclude(m => m.Provincia)
            .Include(f => f.Horarios)
            .Skip((q.Pagina - 1) * q.TamanoPagina)
            .Take(q.TamanoPagina)
            .ToListAsync(ct);

        var items = registros.Select(f => new FarmaciaDirectorioDto(
            f.Id,
            f.Codigo,
            f.Nombre,
            f.Direccion,
            f.Telefono,
            f.TipoPropiedad,
            f.Estado,
            f.MunicipioId,
            f.Municipio.Nombre,
            f.Municipio.ProvinciaId,
            f.Municipio.Provincia.Nombre,
            f.Ubicacion.Y,
            f.Ubicacion.X,
            f.Horarios
                .OrderBy(h => h.DiaSemana)
                .Select(h => new HorarioFarmaciaDto(h.DiaSemana, h.AbreA, h.CierraA, h.Cerrado))
                .ToList()))
            .ToList();

        return BuscarProductosHandler.Paginar(items, total, q.Pagina, q.TamanoPagina);
    }
}

public sealed record BuscarProductosQuery(
    string? Consulta,
    int Pagina,
    int TamanoPagina,
    TipoProducto? Tipo = null)
    : IRequest<PaginaProductosDto>;

public sealed class BuscarProductosQueryValidator : AbstractValidator<BuscarProductosQuery>
{
    public BuscarProductosQueryValidator()
    {
        RuleFor(q => q.Consulta).MaximumLength(120);
        RuleFor(q => q.Pagina).GreaterThan(0);
        RuleFor(q => q.TamanoPagina).InclusiveBetween(1, 100);
    }
}

public sealed partial class BuscarProductosHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<BuscarProductosQuery, PaginaProductosDto>
{
    public async Task<PaginaProductosDto> Handle(BuscarProductosQuery q, CancellationToken ct)
    {
        var productos = db.Productos.AsNoTracking().Where(p => p.Activo);
        if (q.Tipo is { } tipo)
            productos = productos.Where(p => p.Tipo == tipo);

        // «500mg» se busca igual que «500 mg»
        var terminos = NumeroOPalabra().Matches(q.Consulta ?? "").Select(m => m.Value).Distinct().ToList();

        var encontrados = terminos.Aggregate(productos, ConTermino);
        var total = await encontrados.CountAsync(ct);
        var aproximada = false;
        if (total == 0 && terminos.Any(t => ErroresTolerados(t) > 0))
        {
            encontrados = terminos.Aggregate(productos, ConTerminoParecido);
            total = await encontrados.CountAsync(ct);
            aproximada = total > 0;
        }

        var hoy = reloj.HoyEnCuba();
        var items = await Ordenar(encontrados, terminos, aproximada)
            .Skip((q.Pagina - 1) * q.TamanoPagina)
            .Take(q.TamanoPagina)
            .Select(p => new ProductoResumenDto(
                p.Id,
                p.Codigo,
                p.Nombre,
                p.NombreComercial,
                p.Tipo,
                p.Categoria.Nombre,
                p.FormaFarmaceutica,
                p.ViaAdministracion,
                p.Concentracion,
                p.Presentacion,
                p.UnidadInventario,
                p.RequiereReceta,
                p.PrincipiosActivos
                    .OrderBy(pa => pa.PrincipioActivo.Nombre)
                    .Select(pa => pa.PrincipioActivo.Nombre)
                    .ToList(),
                db.Inventarios.Count(i => i.ProductoId == p.Id && i.FarmaciaId != null
                    && i.Cantidad > i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad))))
            .ToListAsync(ct);

        var pagina = Paginar(items, total, q.Pagina, q.TamanoPagina);
        return new PaginaProductosDto(
            pagina.Items, pagina.Total, pagina.Pagina, pagina.TamanoPagina, pagina.TotalPaginas, aproximada);
    }

    [GeneratedRegex(@"\d+|[^\d\s]+")]
    private static partial Regex NumeroOPalabra();

    /// <summary>Las dosis, los códigos y las palabras cortas no se aproximan: 50 mg no es 500 mg.</summary>
    private static int ErroresTolerados(string termino) =>
        !termino.All(char.IsLetter) ? 0 : termino.Length switch { < 4 => 0, < 7 => 1, _ => 2 };

    private static IQueryable<Producto> ConTermino(IQueryable<Producto> productos, string termino) =>
        productos.Where(p =>
            BusquedaTexto.Normalizar(p.Codigo).Contains(BusquedaTexto.Normalizar(termino))
            || BusquedaTexto.Normalizar(p.Nombre).Contains(BusquedaTexto.Normalizar(termino))
            || BusquedaTexto.Normalizar(p.NombreComercial ?? "").Contains(BusquedaTexto.Normalizar(termino))
            || BusquedaTexto.Normalizar(p.Concentracion ?? "").Contains(BusquedaTexto.Normalizar(termino))
            || p.PrincipiosActivos.Any(pa =>
                BusquedaTexto.Normalizar(pa.PrincipioActivo.Nombre).Contains(BusquedaTexto.Normalizar(termino))));

    private static IQueryable<Producto> ConTerminoParecido(IQueryable<Producto> productos, string termino)
    {
        var tolerados = ErroresTolerados(termino);
        if (tolerados == 0) return ConTermino(productos, termino);
        // Una coincidencia exacta tiene distancia 0 salvo que empiece a media palabra
        return productos.Where(p =>
            BusquedaTexto.Normalizar(p.Nombre).Contains(BusquedaTexto.Normalizar(termino))
            || BusquedaTexto.Distancia(termino, p.Nombre + " " + (p.NombreComercial ?? "")) <= tolerados
            || p.PrincipiosActivos.Any(pa =>
                BusquedaTexto.Distancia(termino, pa.PrincipioActivo.Nombre) <= tolerados));
    }

    /// <summary>Primero lo más parecido o lo que empieza por lo escrito; después, por nombre.</summary>
    private static IQueryable<Producto> Ordenar(
        IQueryable<Producto> productos, List<string> terminos, bool aproximada)
    {
        var principal = terminos.FirstOrDefault(t => !aproximada || ErroresTolerados(t) > 0);
        if (principal is null) return productos.OrderBy(p => p.Nombre).ThenBy(p => p.Codigo);

        var ordenados = aproximada
            ? productos.OrderBy(p =>
                BusquedaTexto.Distancia(principal, p.Nombre + " " + (p.NombreComercial ?? "")))
            : productos.OrderBy(p =>
                BusquedaTexto.Normalizar(p.Nombre).StartsWith(BusquedaTexto.Normalizar(principal)) ? 0 : 1);
        return ordenados.ThenBy(p => p.Nombre).ThenBy(p => p.Codigo);
    }

    internal static PaginaDto<T> Paginar<T>(IReadOnlyList<T> items, int total, int pagina, int tamanoPagina) =>
        new(items, total, pagina, tamanoPagina, (int)Math.Ceiling(total / (double)tamanoPagina));
}

public sealed record ObtenerProductoQuery(Guid ProductoId) : IRequest<ProductoDetalleDto>;

public sealed class ObtenerProductoHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<ObtenerProductoQuery, ProductoDetalleDto>
{
    public async Task<ProductoDetalleDto> Handle(ObtenerProductoQuery q, CancellationToken ct)
    {
        var producto = await db.Productos.AsNoTracking()
            .Include(p => p.Categoria)
            .Include(p => p.Guia)
            .Include(p => p.PrincipiosActivos)
                .ThenInclude(pa => pa.PrincipioActivo)
            .SingleOrDefaultAsync(p => p.Id == q.ProductoId && p.Activo, ct);

        if (producto is null)
            throw new NoEncontradoException("El producto solicitado no existe.");

        var hoy = reloj.HoyEnCuba();
        var farmaciasConExistencia = await db.Inventarios.AsNoTracking()
            .CountAsync(i => i.ProductoId == producto.Id && i.FarmaciaId != null
                && i.Cantidad > i.Lotes.Where(l => l.FechaVencimiento < hoy).Sum(l => l.Cantidad), ct);

        var alternativas = await (
            from alternativa in db.AlternativasProducto.AsNoTracking()
            join productoAlternativo in db.Productos.AsNoTracking()
                on alternativa.AlternativaId equals productoAlternativo.Id
            where alternativa.ProductoId == producto.Id
                && alternativa.EstadoValidacion == EstadoValidacionAlternativa.Validada
                && productoAlternativo.Activo
            orderby productoAlternativo.Nombre
            select new AlternativaProductoDto(
                productoAlternativo.Id,
                productoAlternativo.Codigo,
                productoAlternativo.Nombre,
                productoAlternativo.Concentracion,
                productoAlternativo.Presentacion,
                alternativa.Motivo))
            .ToListAsync(ct);

        var resumen = new ProductoResumenDto(
            producto.Id,
            producto.Codigo,
            producto.Nombre,
            producto.NombreComercial,
            producto.Tipo,
            producto.Categoria.Nombre,
            producto.FormaFarmaceutica,
            producto.ViaAdministracion,
            producto.Concentracion,
            producto.Presentacion,
            producto.UnidadInventario,
            producto.RequiereReceta,
            producto.PrincipiosActivos
                .OrderBy(pa => pa.PrincipioActivo.Nombre)
                .Select(pa => pa.PrincipioActivo.Nombre)
                .ToList(),
            farmaciasConExistencia);
        var principiosActivos = producto.PrincipiosActivos
            .OrderBy(pa => pa.PrincipioActivo.Nombre)
            .Select(pa => new PrincipioActivoProductoDto(
                pa.PrincipioActivo.Nombre, pa.Cantidad, pa.Unidad))
            .ToList();
        var guia = producto.Guia is null
            ? null
            : new GuiaProductoDto(
                producto.Guia.ParaQueSirve,
                producto.Guia.Descripcion,
                producto.Guia.Advertencias,
                producto.Guia.Conservacion,
                producto.Guia.Fuente,
                AFechaUtc(producto.Guia.RevisadoEn));

        return new ProductoDetalleDto(resumen, principiosActivos, guia, alternativas);
    }

    private static DateTimeOffset? AFechaUtc(DateTime? fecha) =>
        fecha is null ? null : new DateTimeOffset(DateTime.SpecifyKind(fecha.Value, DateTimeKind.Utc));
}

public sealed record BuscarDisponibilidadQuery(
    Guid ProductoId,
    Guid? MunicipioId,
    double? Latitud,
    double? Longitud,
    double? RadioKm,
    bool SoloStockVerificado,
    bool AbiertaAhora,
    TipoPropiedadFarmacia? TipoPropiedad,
    int Pagina,
    int TamanoPagina) : IRequest<PaginaDto<DisponibilidadFarmaciaDto>>;

public sealed class BuscarDisponibilidadQueryValidator : AbstractValidator<BuscarDisponibilidadQuery>
{
    public BuscarDisponibilidadQueryValidator()
    {
        RuleFor(q => q.Pagina).GreaterThan(0);
        RuleFor(q => q.TamanoPagina).InclusiveBetween(1, 100);
        RuleFor(q => q.Latitud).InclusiveBetween(-90, 90).When(q => q.Latitud.HasValue);
        RuleFor(q => q.Longitud).InclusiveBetween(-180, 180).When(q => q.Longitud.HasValue);
        RuleFor(q => q).Must(q => q.Latitud.HasValue == q.Longitud.HasValue)
            .WithMessage("La latitud y la longitud deben enviarse juntas.");
        RuleFor(q => q.RadioKm).InclusiveBetween(0.1, 100).When(q => q.RadioKm.HasValue);
        RuleFor(q => q).Must(q => !q.RadioKm.HasValue || q.Latitud.HasValue)
            .WithMessage("El radio requiere una latitud y longitud.");
    }
}

public sealed class BuscarDisponibilidadHandler(IAbastoDbContext db, TimeProvider reloj)
    : IRequestHandler<BuscarDisponibilidadQuery, PaginaDto<DisponibilidadFarmaciaDto>>
{
    public async Task<PaginaDto<DisponibilidadFarmaciaDto>> Handle(
        BuscarDisponibilidadQuery q, CancellationToken ct)
    {
        if (!await db.Productos.AnyAsync(p => p.Id == q.ProductoId && p.Activo, ct))
            throw new NoEncontradoException("El producto solicitado no existe.");

        var farmacias = db.Farmacias.AsNoTracking().Where(f => f.Estado == EstadoUnidad.Activa);
        if (q.MunicipioId is { } municipioId)
            farmacias = farmacias.Where(f => f.MunicipioId == municipioId);
        if (q.TipoPropiedad is { } tipoPropiedad)
            farmacias = farmacias.Where(f => f.TipoPropiedad == tipoPropiedad);
        if (q.AbiertaAhora)
        {
            var horaLocal = TimeZoneInfo.ConvertTime(
                reloj.GetUtcNow(),
                TimeZoneInfo.FindSystemTimeZoneById("America/Havana"));
            var dia = (DiaSemana)(((int)horaLocal.DayOfWeek + 6) % 7);
            var hora = TimeOnly.FromDateTime(horaLocal.DateTime);
            farmacias = farmacias.Where(f => f.Horarios.Any(h =>
                h.DiaSemana == dia
                && !h.Cerrado
                && h.AbreA.HasValue
                && h.CierraA.HasValue
                && (h.AbreA <= hora && h.CierraA > hora
                    || h.CierraA < h.AbreA && (hora >= h.AbreA || hora < h.CierraA))));
        }

        var umbrales = await UmbralesInventario.CargarAsync(db, ct);
        var ahora = reloj.GetUtcNow().UtcDateTime;
        var hoy = reloj.HoyEnCuba();
        var inventarios = db.Inventarios.AsNoTracking()
            .Where(i => i.ProductoId == q.ProductoId && i.FarmaciaId != null);
        var disponibilidad =
            from farmacia in farmacias
            join inventario in inventarios on (Guid?)farmacia.Id equals inventario.FarmaciaId into grupoInventario
            from inventario in grupoInventario.DefaultIfEmpty()
            select new
            {
                Farmacia = farmacia,
                Municipio = farmacia.Municipio.Nombre,
                Inventario = inventario,
                // Lo vencido sigue en el estante, pero para el ciudadano no está disponible
                Vencida = db.LotesInventario
                    .Where(l => l.InventarioId == inventario.Id && l.FechaVencimiento < hoy)
                    .Sum(l => l.Cantidad),
            };
        if (q.SoloStockVerificado)
        {
            var verificadaDesde = ahora.AddHours(-umbrales.HorasVerificada);
            disponibilidad = disponibilidad.Where(x =>
                x.Inventario != null
                && x.Inventario.Cantidad > x.Vencida
                && x.Inventario.UltimaActualizacionEn >= verificadaDesde);
        }

        Point? origen = q.Latitud is { } latitud && q.Longitud is { } longitud
            ? new Point(longitud, latitud) { SRID = 4326 }
            : null;

        if (origen is not null && q.RadioKm is { } radioKm)
            disponibilidad = disponibilidad.Where(x => x.Farmacia.Ubicacion.Distance(origen) <= radioKm * 1000);

        var total = await disponibilidad.CountAsync(ct);
        var ordenada = origen is null
            ? disponibilidad.OrderBy(x => x.Farmacia.Nombre)
            : disponibilidad
                .OrderBy(x => x.Farmacia.Ubicacion.Distance(origen))
                .ThenBy(x => x.Farmacia.Nombre);
        var registros = await ordenada
            .Skip((q.Pagina - 1) * q.TamanoPagina)
            .Take(q.TamanoPagina)
            .ToListAsync(ct);

        var items = registros.Select(x => new DisponibilidadFarmaciaDto(
            x.Farmacia.Id,
            x.Farmacia.Codigo,
            x.Farmacia.Nombre,
            x.Farmacia.TipoPropiedad,
            x.Farmacia.Direccion,
            x.Farmacia.MunicipioId,
            x.Municipio,
            x.Farmacia.Telefono,
            x.Farmacia.Ubicacion.Y,
            x.Farmacia.Ubicacion.X,
            origen is null ? null : DistanciaMetros(origen, x.Farmacia.Ubicacion),
            x.Inventario?.Cantidad - x.Vencida,
            x.Inventario?.Minimo,
            x.Inventario?.Maximo,
            x.Inventario is null
                ? EstadoDisponibilidad.SinInformacion
                : ReglasInventario.CalcularDisponibilidad(
                    x.Inventario.Cantidad - x.Vencida, x.Inventario.Minimo, x.Inventario.Maximo, umbrales.BajoPct),
            x.Inventario is null
                ? NivelConfianza.Desactualizada
                : ReglasInventario.CalcularConfianza(
                    x.Inventario.UltimaActualizacionEn, ahora, umbrales.HorasVerificada, umbrales.HorasDesactualizada),
            AFechaUtc(x.Inventario?.UltimaActualizacionEn)))
            .ToList();

        return BuscarProductosHandler.Paginar(items, total, q.Pagina, q.TamanoPagina);
    }

    private static double DistanciaMetros(Point origen, Point destino)
    {
        const double radioTierraMetros = 6_371_000;
        var lat1 = origen.Y * Math.PI / 180;
        var lat2 = destino.Y * Math.PI / 180;
        var deltaLat = (destino.Y - origen.Y) * Math.PI / 180;
        var deltaLon = (destino.X - origen.X) * Math.PI / 180;
        var a = Math.Pow(Math.Sin(deltaLat / 2), 2)
            + Math.Cos(lat1) * Math.Cos(lat2) * Math.Pow(Math.Sin(deltaLon / 2), 2);
        return 2 * radioTierraMetros * Math.Asin(Math.Sqrt(a));
    }

    private static DateTimeOffset? AFechaUtc(DateTime? fecha) =>
        fecha is null ? null : new DateTimeOffset(DateTime.SpecifyKind(fecha.Value, DateTimeKind.Utc));
}

public sealed record ObtenerFarmaciaQuery(Guid FarmaciaId) : IRequest<FarmaciaDetalleDto>;

public sealed class ObtenerFarmaciaHandler(IAbastoDbContext db)
    : IRequestHandler<ObtenerFarmaciaQuery, FarmaciaDetalleDto>
{
    public async Task<FarmaciaDetalleDto> Handle(ObtenerFarmaciaQuery q, CancellationToken ct)
    {
        var farmacia = await db.Farmacias.AsNoTracking()
            .Include(f => f.Municipio)
                .ThenInclude(m => m.Provincia)
            .Include(f => f.Horarios)
            .SingleOrDefaultAsync(f => f.Id == q.FarmaciaId, ct);

        if (farmacia is null)
            throw new NoEncontradoException("La farmacia solicitada no existe.");

        return new FarmaciaDetalleDto(
            farmacia.Id,
            farmacia.Codigo,
            farmacia.Nombre,
            farmacia.Direccion,
            farmacia.Telefono,
            farmacia.TipoPropiedad,
            farmacia.Estado,
            farmacia.MunicipioId,
            farmacia.Municipio.Nombre,
            farmacia.Municipio.Provincia.Nombre,
            farmacia.Ubicacion.Y,
            farmacia.Ubicacion.X,
            farmacia.Horarios
                .OrderBy(h => h.DiaSemana)
                .Select(h => new HorarioFarmaciaDto(h.DiaSemana, h.AbreA, h.CierraA, h.Cerrado))
                .ToList());
    }
}
