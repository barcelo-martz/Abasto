using Abasto.Api.Extensions;
using Abasto.Api.Middleware;
using Abasto.Api.Controllers;
using Abasto.Api.Services;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Abasto.Application;
using Abasto.Infrastructure;
using Abasto.Infrastructure.Identity;
using Abasto.Infrastructure.Persistence;
using Microsoft.OpenApi;
using System.Text.Json;
using System.Text.Json.Serialization;
using Abasto.Infrastructure.Persistence.Seed;
using Abasto.Infrastructure.Recetas;
using Abasto.Infrastructure.Rutas;
using Abasto.Application.Common.Abstractions;

LoadEnvFile();

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddAplicacion();
builder.Services.AddIdentidad();
builder.Services.AddAutenticacionJwt(builder.Configuration);
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ManejadorExcepciones>();
builder.Services.AddHostedService<RevisionAlertas>();
builder.Services.AddHostedService<RevisionAvisosLlegada>();
// Kestrel no anuncia qué servidor es: no da pistas para buscar vulnerabilidades conocidas
builder.WebHost.ConfigureKestrel(kestrel => kestrel.AddServerHeader = false);
builder.Services.AddRateLimiter(options =>
{
    // Entrar, registrarse y recuperar la contraseña no exigen cuenta: se limita por dirección para frenar a quien
    // prueba contraseñas o tokens en masa o manda correos sin parar. El login además bloquea la cuenta tras varios
    // fallos. Es holgado porque en Cuba muchos usuarios salen a internet por la misma dirección (NAT del operador).
    var acceso = builder.Configuration.GetSection("LimitePeticiones:Acceso");
    options.AddPolicy(AuthController.LimiteAcceso, contexto => RateLimitPartition.GetFixedWindowLimiter(
        contexto.Connection.RemoteIpAddress?.ToString() ?? "desconocida",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = acceso.GetValue("Permitidas", 30),
            Window = TimeSpan.FromMinutes(acceso.GetValue("Minutos", 5)),
        }));
    // «Contáctenos» no exige cuenta: cada dirección puede enviar pocos mensajes seguidos
    options.AddPolicy(ContactoController.LimiteEnvios, contexto => RateLimitPartition.GetFixedWindowLimiter(
        contexto.Connection.RemoteIpAddress?.ToString() ?? "desconocida",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(15) }));
    // Leer una receta ocupa al servidor varios segundos: cada dirección puede pedir unas pocas seguidas
    options.AddPolicy(RecetasController.LimiteLecturas, contexto => RateLimitPartition.GetFixedWindowLimiter(
        contexto.Connection.RemoteIpAddress?.ToString() ?? "desconocida",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(10) }));
    options.OnRejected = async (rechazo, ct) =>
    {
        var politica = rechazo.HttpContext.GetEndpoint()?.Metadata.GetMetadata<EnableRateLimitingAttribute>()
            ?.PolicyName;
        var (titulo, detalle) = politica switch
        {
            RecetasController.LimiteLecturas => ("Demasiadas lecturas seguidas",
                "Ya leímos varias recetas tuyas. Espera unos minutos o escribe los medicamentos a mano."),
            AuthController.LimiteAcceso => ("Demasiados intentos seguidos",
                "Hubo muchos intentos desde tu conexión. Espera unos minutos y vuelve a probar."),
            _ => ("Demasiados mensajes seguidos",
                "Ya recibimos varios mensajes tuyos. Espera unos minutos antes de enviar otro."),
        };
        var respuesta = rechazo.HttpContext.Response;
        respuesta.StatusCode = StatusCodes.Status429TooManyRequests;
        if (rechazo.Lease.TryGetMetadata(MetadataName.RetryAfter, out var espera))
            respuesta.Headers.RetryAfter = ((int)Math.Ceiling(espera.TotalSeconds)).ToString();
        await respuesta.WriteAsJsonAsync(new ProblemDetails
        {
            Status = StatusCodes.Status429TooManyRequests,
            Title = titulo,
            Detail = detalle,
        }, options: null, contentType: "application/problem+json", cancellationToken: ct);
    };
});

builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
            options.JsonSerializerOptions.Converters.Add(
                new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseUpper)));

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Description = "Pega solo el access token, sin la palabra Bearer.",
    });
    c.AddSecurityRequirement(documento => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", documento)] = [],
    });
});

var corsOrigins = builder.Configuration["CORS_ORIGINS"]
    ?? (builder.Environment.IsDevelopment()
        ? "http://localhost:3000,http://localhost:3001"
        : throw new InvalidOperationException("Falta CORS_ORIGINS. Revisa infra/.env"));

var allowedOrigins = corsOrigins
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy => policy
        .WithOrigins(allowedOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()));

var app = builder.Build();

app.UseCabecerasSeguridad();
app.UseExceptionHandler();
app.UseStatusCodePages();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Fuera de desarrollo el navegador recuerda que este sitio va siempre por HTTPS (RNF-7)
if (!app.Environment.IsDevelopment())
    app.UseHsts();
app.UseHttpsRedirection();
app.UseCors();
app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", async (AbastoDbContext db, CancellationToken ct) =>
{
    var dbUp = await db.Database.CanConnectAsync(ct);
    var body = new { status = dbUp ? "ok" : "degraded", database = dbUp ? "up" : "down" };
    return dbUp ? Results.Ok(body) : Results.Json(body, statusCode: 503);
})
.WithName("Health")
.WithTags("System");

app.MapControllers();

using (var scope = app.Services.CreateScope())
{
    // No se aplican solas: avisar evita errores confusos cuando falta una
    try
    {
        var pendientes = (await scope.ServiceProvider.GetRequiredService<AbastoDbContext>()
            .Database.GetPendingMigrationsAsync()).ToList();
        if (pendientes.Count > 0)
            app.Logger.LogWarning(
                "La base de datos no tiene aplicadas {Cantidad} migraciones ({Migraciones}). Detén la API y ejecuta: " +
                "dotnet ef database update -p apps/api/src/Abasto.Infrastructure -s apps/api/src/Abasto.Api",
                pendientes.Count, string.Join(", ", pendientes));
    }
    catch (Exception ex) { app.Logger.LogWarning(ex, "No se pudo comprobar si faltan migraciones."); }


    try { await scope.ServiceProvider.GetRequiredService<AdminSeeder>().EjecutarAsync(); }
    catch (Exception ex) { app.Logger.LogWarning(ex, "No se pudo crear el administrador inicial."); }
}

if (app.Environment.IsDevelopment() && app.Configuration.GetValue<bool>("Seed:Desarrollo"))
{
    using var scope = app.Services.CreateScope();
    try { await scope.ServiceProvider.GetRequiredService<DatosDesarrolloSeeder>().EjecutarAsync(); }
    catch (Exception ex) { app.Logger.LogWarning(ex, "No se pudieron crear los datos de desarrollo."); }
}

var api = app.MapGroup("/api");

// El lector de recetas es otro contenedor: si no responde, avisar ahora y no cuando alguien suba una foto.
app.Lifetime.ApplicationStarted.Register(() => _ = Task.Run(async () =>
{
    var lector = app.Services.GetRequiredService<ILectorReceta>();
    using var limite = new CancellationTokenSource(TimeSpan.FromSeconds(3));
    if (await lector.EstaDisponibleAsync(limite.Token)) return;
    app.Logger.LogWarning(
        "El lector de recetas ({Proveedor}) no responde en {Direccion}. La lectura de recetas por foto dará " +
        "«no disponible» hasta que lo levantes: docker compose -f infra/docker-compose.yml up -d ocr",
        lector.Proveedor, (lector as LectorRecetaExterno)?.Direccion?.ToString() ?? "su dirección configurada");
}));

// Lo mismo con el motor de rutas: sin él, el recorrido sale en línea recta.
app.Lifetime.ApplicationStarted.Register(() => _ = Task.Run(async () =>
{
    var rutas = app.Services.GetRequiredService<IServicioRutas>();
    using var limite = new CancellationTokenSource(TimeSpan.FromSeconds(3));
    if (await rutas.EstaDisponibleAsync(limite.Token)) return;
    app.Logger.LogWarning(
        "El motor de rutas ({Proveedor}) no responde en {Direccion}. Los recorridos saldrán en línea recta hasta " +
        "que lo levantes: docker compose -f infra/docker-compose.yml up -d rutas",
        rutas.Proveedor, (rutas as ServicioRutasOsrm)?.Direccion?.ToString() ?? "su dirección configurada");
}));

app.Run();

static void LoadEnvFile()
{
    var dir = new DirectoryInfo(Directory.GetCurrentDirectory());
    while (dir is not null)
    {
        var path = Path.Combine(dir.FullName, "infra", ".env");
        if (File.Exists(path))
        {
            foreach (var raw in File.ReadAllLines(path))
            {
                var line = raw.Trim();
                if (line.Length == 0 || line.StartsWith('#')) continue;

                var i = line.IndexOf('=');
                if (i <= 0) continue;

                var key = line[..i].Trim();
                var value = line[(i + 1)..].Trim().Trim('"');
                if (Environment.GetEnvironmentVariable(key) is null)
                    Environment.SetEnvironmentVariable(key, value);
            }
            return;
        }
        dir = dir.Parent;
    }
}

public partial class Program;
