using Abasto.Application.Features.Alertas;
using MediatR;

namespace Abasto.Api.Services;

/// <summary>Repasa las alertas de ruptura al arrancar y cada hora.</summary>
public sealed class RevisionAlertas(
    IServiceScopeFactory ambitos, TimeProvider reloj, ILogger<RevisionAlertas> logger) : BackgroundService
{
    private static readonly TimeSpan Cada = TimeSpan.FromHours(1);

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var temporizador = new PeriodicTimer(Cada, reloj);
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
            await ambito.ServiceProvider.GetRequiredService<ISender>().Send(new RevisarAlertasCommand(), ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "No se pudieron revisar las alertas de ruptura. Se reintenta en la próxima revisión.");
        }
    }
}
