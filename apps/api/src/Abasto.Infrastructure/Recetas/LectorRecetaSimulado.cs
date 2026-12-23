using Abasto.Application.Common.Abstractions;

namespace Abasto.Infrastructure.Recetas;

/// <summary>
/// Lector de demostración: no mira la imagen y devuelve siempre la misma receta, escrita con
/// medicamentos del catálogo de desarrollo. Sirve para probar el flujo sin el servicio de lectura.
/// </summary>
public sealed class LectorRecetaSimulado : ILectorReceta
{
    public const string Nombre = "SIMULADO";

    public string Proveedor => Nombre;

    public Task<string> LeerTextoAsync(byte[] imagen, string tipoContenido, CancellationToken ct) =>
        Task.FromResult("""
            Receta médica
            Rp/
            1. Amoxicilina 500 mg cápsulas #20
            2. Enalapril 10 mg tabletas #30
            3. Paracetamol 500 mg #10
            """);

    public Task<bool> EstaDisponibleAsync(CancellationToken ct) => Task.FromResult(true);
}
