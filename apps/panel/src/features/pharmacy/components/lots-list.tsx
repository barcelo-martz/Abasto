import type { LoteDto, UnidadInventario } from "@abasto/contracts";
import { cn, Icon } from "@abasto/ui";
import { conUnidad, loteVencePronto, textoVencimiento } from "../stock";

const VISIBLES = 3;

export function LotExpiry({ lote }: { lote: LoteDto }) {
  const pronto = loteVencePronto(lote);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap",
        lote.vencido
          ? "font-semibold text-error"
          : pronto
            ? "font-semibold text-on-low-container"
            : "text-on-surface-variant",
      )}
    >
      {(lote.vencido || pronto) && <Icon name="event_busy" size={16} />}
      {textoVencimiento(lote)}
    </span>
  );
}

export function LotsList({ lotes, unidad }: { lotes: LoteDto[]; unidad: UnidadInventario }) {
  if (lotes.length === 0) return <span className="text-on-surface-variant">Sin lotes</span>;
  const resto = lotes.slice(VISIBLES);
  const lista = (grupo: LoteDto[]) => (
    <ul className="flex flex-col gap-space-xs">
      {grupo.map((lote) => (
        <li key={lote.id}>
          <p className="tabular text-on-surface">
            <span className="font-semibold">{lote.codigo}</span> ·{" "}
            {conUnidad(lote.cantidad, unidad)}
          </p>
          <LotExpiry lote={lote} />
        </li>
      ))}
    </ul>
  );
  return (
    <>
      {lista(lotes.slice(0, VISIBLES))}
      {resto.length > 0 && (
        <details className="mt-space-xs">
          <summary className="w-fit cursor-pointer rounded font-semibold text-secondary">
            {resto.length === 1 ? "1 lote más" : `${resto.length} lotes más`}
          </summary>
          <div className="mt-space-xs">{lista(resto)}</div>
        </details>
      )}
    </>
  );
}
