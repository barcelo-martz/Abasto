namespace Abasto.Application.Common.Extensions;

public static class FechasExtensions
{
    private static readonly TimeZoneInfo ZonaCuba = TimeZoneInfo.FindSystemTimeZoneById("America/Havana");

    /// <summary>Fecha del calendario en Cuba: los vencimientos no dependen de la hora UTC del servidor.</summary>
    public static DateOnly HoyEnCuba(this TimeProvider reloj) => reloj.GetUtcNow().UtcDateTime.AFechaCuba();

    /// <summary>Fecha en Cuba de un instante guardado en UTC.</summary>
    public static DateOnly AFechaCuba(this DateTime instanteUtc) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(
            DateTime.SpecifyKind(instanteUtc, DateTimeKind.Utc), ZonaCuba));

    /// <summary>Instante UTC en que empieza una fecha en Cuba.</summary>
    public static DateTime InicioEnUtc(this DateOnly fecha)
    {
        var local = fecha.ToDateTime(TimeOnly.MinValue);
        // El cambio de hora cubano ocurre a medianoche: ese día las 00:00 no existen
        if (ZonaCuba.IsInvalidTime(local)) local = local.AddHours(1);
        return TimeZoneInfo.ConvertTimeToUtc(local, ZonaCuba);
    }
}
