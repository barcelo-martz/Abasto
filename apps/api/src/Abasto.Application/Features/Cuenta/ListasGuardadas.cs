using Abasto.Application.Common.Abstractions;
using Abasto.Application.Common.Excepciones;
using Abasto.Application.Common.Extensions;
using Abasto.Application.Features.Catalogo;
using Abasto.Domain.Entities;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Abasto.Application.Features.Cuenta;

public sealed record ProductoGuardadoDto(Guid ProductoId, string Nombre, string? Concentracion);

/// <param name="Productos">Por nombre. Los retirados del catálogo no aparecen.</param>
public sealed record ListaGuardadaDto(
    Guid Id, string Nombre, DateTime ActualizadaEn, IReadOnlyList<ProductoGuardadoDto> Productos);

/// <summary>Las listas del ciudadano, la última que cambió primero (HU-8).</summary>
public sealed record ListarListasQuery : IRequest<IReadOnlyList<ListaGuardadaDto>>;

public sealed class ListarListasHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<ListarListasQuery, IReadOnlyList<ListaGuardadaDto>>
{
    public Task<IReadOnlyList<ListaGuardadaDto>> Handle(ListarListasQuery q, CancellationToken ct) =>
        db.ListasDe(actual.AsegurarCiudadano(), null, ct);
}

public sealed record GuardarListaRequest(string Nombre, IReadOnlyList<Guid> ProductoIds);

/// <summary>Crea una lista, o la reemplaza entera si se indica su id.</summary>
public sealed record GuardarListaCommand(Guid? Id, GuardarListaRequest Datos) : IRequest<ListaGuardadaDto>;

public sealed class GuardarListaValidator : AbstractValidator<GuardarListaCommand>
{
    public GuardarListaValidator()
    {
        RuleFor(x => x.Datos.Nombre).Must(n => !string.IsNullOrWhiteSpace(n))
            .WithMessage("Ponle un nombre a la lista, por ejemplo «Tratamiento de mamá».")
            .MaximumLength(150).OverridePropertyName("nombre");
        RuleFor(x => x.Datos.ProductoIds).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("La lista está vacía.")
            .Must(ids => ids.Distinct().Count() <= CoberturaListaValidator.MaximoProductos)
            .WithMessage($"La lista admite hasta {CoberturaListaValidator.MaximoProductos} medicamentos.")
            .OverridePropertyName("productoIds");
    }
}

public sealed class GuardarListaHandler(IAbastoDbContext db, ICurrentUser actual)
    : IRequestHandler<GuardarListaCommand, ListaGuardadaDto>
{
    private const int MaximoListas = 20;

    public async Task<ListaGuardadaDto> Handle(GuardarListaCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.AsegurarCiudadano();
        var ids = cmd.Datos.ProductoIds.Distinct().ToList();
        var existentes = await db.Productos.Where(p => ids.Contains(p.Id) && p.Activo).Select(p => p.Id)
            .ToListAsync(ct);
        if (existentes.Count != ids.Count)
            throw GuardadoExtensions.ErrorDeCampo("productoIds", "Algún medicamento ya no está en el catálogo. Quítalo.");

        ListaMedicamentos lista;
        if (cmd.Id is { } id)
        {
            lista = await db.ListasMedicamentos.Include(l => l.Items)
                .SingleOrDefaultAsync(l => l.Id == id && l.UsuarioId == usuarioId, ct)
                ?? throw new NoEncontradoException("Esa lista no existe.");
            db.ListasMedicamentosItems.RemoveRange(lista.Items);
            lista.Items.Clear();
            // Sin esto, cambiar solo los medicamentos no movería la fecha de la lista
            lista.ActualizadoEn = DateTime.UtcNow;
        }
        else
        {
            if (await db.ListasMedicamentos.CountAsync(l => l.UsuarioId == usuarioId, ct) >= MaximoListas)
                throw new ConflictoException($"Puedes guardar hasta {MaximoListas} listas. Borra alguna que ya no uses.");
            lista = new ListaMedicamentos { UsuarioId = usuarioId };
            db.ListasMedicamentos.Add(lista);
        }

        lista.Nombre = cmd.Datos.Nombre.Trim();
        foreach (var productoId in ids)
            db.ListasMedicamentosItems.Add(new ListaMedicamentosItem { ListaId = lista.Id, ProductoId = productoId });
        await db.SaveChangesAsync(ct);
        return (await db.ListasDe(usuarioId, lista.Id, ct)).Single();
    }
}

public sealed record BorrarListaCommand(Guid Id) : IRequest;

public sealed class BorrarListaHandler(IAbastoDbContext db, ICurrentUser actual) : IRequestHandler<BorrarListaCommand>
{
    public async Task Handle(BorrarListaCommand cmd, CancellationToken ct)
    {
        var usuarioId = actual.AsegurarCiudadano();
        await db.ListasMedicamentos.Where(l => l.Id == cmd.Id && l.UsuarioId == usuarioId).ExecuteDeleteAsync(ct);
    }
}

internal static class ConsultaListas
{
    public static async Task<IReadOnlyList<ListaGuardadaDto>> ListasDe(
        this IAbastoDbContext db, Guid usuarioId, Guid? soloId, CancellationToken ct)
    {
        var listas = db.ListasMedicamentos.AsNoTracking().Where(l => l.UsuarioId == usuarioId);
        if (soloId is { } id) listas = listas.Where(l => l.Id == id);
        var filas = await listas.OrderByDescending(l => l.ActualizadoEn)
            .Select(l => new
            {
                l.Id,
                l.Nombre,
                l.ActualizadoEn,
                Productos = (
                    from i in l.Items
                    join p in db.Productos on i.ProductoId equals p.Id
                    where p.Activo
                    orderby p.Nombre, p.Concentracion
                    select new ProductoGuardadoDto(p.Id, p.Nombre, p.Concentracion)).ToList(),
            })
            .ToListAsync(ct);
        return filas.Select(l => new ListaGuardadaDto(l.Id, l.Nombre, l.ActualizadoEn, l.Productos)).ToList();
    }
}
