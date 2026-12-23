using Abasto.Application.Common.Abstractions;
using Abasto.Infrastructure.Persistence;
using Abasto.Infrastructure.Recetas;
using Abasto.Infrastructure.Rutas;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Abasto.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, IConfiguration configuration)
    {
        var connection = new NpgsqlConnectionStringBuilder
        {
            Host = configuration["Database:Host"] ?? "localhost",
            Port = int.Parse(configuration["Database:Port"] ?? "5432"),
            Username = Require("POSTGRES_USER"),
            Password = Require("POSTGRES_PASSWORD"),
            Database = Require("POSTGRES_DB"),
        };

        services.AddDbContext<AbastoDbContext>(options => options
            .UseNpgsql(connection.ConnectionString, npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .AddInterceptors(new AuditoriaFechasInterceptor()));

        services.AddLectorReceta(configuration);
        services.AddServicioRutas(configuration);
        return services;
    }

    /// <summary>
    /// El lector de recetas se elige por configuración (Recetas:Proveedor): TESSERACT, el servicio de
    /// infra/docker-compose.yml, o SIMULADO para probar sin él. Cambiarlo no toca nada más.
    /// </summary>
    private static void AddLectorReceta(this IServiceCollection services, IConfiguration configuration)
    {
        var proveedor = (configuration["Recetas:Proveedor"] ?? LectorRecetaExterno.Nombre).ToUpperInvariant();
        if (proveedor == LectorRecetaSimulado.Nombre)
        {
            services.AddSingleton<ILectorReceta, LectorRecetaSimulado>();
            return;
        }
        if (proveedor != LectorRecetaExterno.Nombre)
            throw new InvalidOperationException($"Recetas:Proveedor «{proveedor}» no existe: usa TESSERACT o SIMULADO.");

        // Un solo cliente para toda la aplicación, que renueva sus conexiones de vez en cuando
        var http = new HttpClient(new SocketsHttpHandler { PooledConnectionLifetime = TimeSpan.FromMinutes(5) })
        {
            BaseAddress = new Uri((configuration["Recetas:UrlTesseract"] ?? "http://localhost:8884").TrimEnd('/') + "/"),
            Timeout = TimeSpan.FromSeconds(int.Parse(configuration["Recetas:SegundosEspera"] ?? "45")),
        };
        services.AddSingleton<ILectorReceta>(new LectorRecetaExterno(http));
    }

    /// <summary>
    /// El motor de rutas se elige por configuración (Rutas:Proveedor): OSRM, el servicio de infra/docker-compose.yml,
    /// o LINEA_RECTA para calcular sin calles.
    /// </summary>
    private static void AddServicioRutas(this IServiceCollection services, IConfiguration configuration)
    {
        var proveedor = (configuration["Rutas:Proveedor"] ?? ServicioRutasOsrm.Nombre).ToUpperInvariant();
        if (proveedor == ServicioRutasLineaRecta.Nombre)
        {
            services.AddSingleton<IServicioRutas, ServicioRutasLineaRecta>();
            return;
        }
        if (proveedor != ServicioRutasOsrm.Nombre)
            throw new InvalidOperationException($"Rutas:Proveedor «{proveedor}» no existe: usa OSRM o LINEA_RECTA.");

        var http = new HttpClient(new SocketsHttpHandler { PooledConnectionLifetime = TimeSpan.FromMinutes(5) })
        {
            BaseAddress = new Uri((configuration["Rutas:UrlOsrm"] ?? "http://localhost:8885").TrimEnd('/') + "/"),
            Timeout = TimeSpan.FromSeconds(int.Parse(configuration["Rutas:SegundosEspera"] ?? "8")),
        };
        services.AddSingleton<IServicioRutas>(sp =>
            new ServicioRutasOsrm(http, sp.GetRequiredService<ILogger<ServicioRutasOsrm>>()));
    }

    private static string Require(string name) =>
        Environment.GetEnvironmentVariable(name)
        ?? throw new InvalidOperationException($"Falta la variable de entorno {name}. Revisa infra/.env");
}
