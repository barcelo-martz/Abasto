using Abasto.Application.Features.Cuenta;
using MediatR;

namespace Abasto.Api.Services;

/// <summary>
/// Revisa los «avísame cuando llegue» al arrancar y cada pocos minutos (Avisos:MinutosEntreRevisiones, 5 por
/// defecto). Revisar cada cierto tiempo cubre todas las formas en que llega un medicamento: conteo, recepción de una
/// distribución, traslado o carga desde archivo.
/// </summary>
public sealed class RevisionAvisosLlegada(
    IServiceScopeFactory ambitos, TimeProvider reloj, IConfiguration configuracion,
    ILogger<RevisionAvisosLlegada> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        var cada = TimeSpan.FromMinutes(Math.Max(1, configuracion.GetValue("Avisos:MinutosEntreRevisiones", 5)));
        using var temporizador = new PeriodicTimer(cada, reloj);
        try
        {
            do await RevisarAsync(ct);
            while (await temporizador.WaitForNextTickAsync(ct));
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // La API se está cerrando
        }
    }

    private async Task RevisarAsync(CancellationToken ct)
    {
        try
        {
            await using var ambito = ambitos.CreateAsyncScope();
            var cumplidos = await ambito.ServiceProvider.GetRequiredService<ISender>()
                .Send(new RevisarAvisosLlegadaCommand(), ct);
            if (cumplidos > 0) logger.LogInformation("Se avisó a {Cantidad} ciudadanos de una llegada.", cumplidos);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "No se pudieron revisar los avisos de llegada. Se reintenta en la próxima revisión.");
        }
    }
}
