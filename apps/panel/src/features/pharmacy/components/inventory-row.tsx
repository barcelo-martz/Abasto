import { ETIQUETA_FORMA } from "@/lib/catalog";
import { RUTAS_GESTION } from "@/config/routes";
import type { RenglonInventarioDto, UnidadGestion } from "@abasto/contracts";
import {
  AvailabilityPill,
  Button,
  cn,
  Icon,
  IconButton,
  StockBar,
  SyncChip,
  TableCell,
  TableRow,
} from "@abasto/ui";
import Link from "next/link";
import {
  conUnidad,
  conVencidos,
  dinero,
  disponibleDe,
  ESTADO_STOCK,
  nombreDe,
  numero,
  textoMomento,
} from "../stock";
import { LotsList } from "./lots-list";

export function InventoryRow({
  unidad,
  renglon,
  pendiente,
  onMovement,
  onLocation,
}: {
  unidad: UnidadGestion;
  renglon: RenglonInventarioDto;
  /** Tiene cambios que aún no llegaron al servidor. */
  pendiente: boolean;
  onMovement: () => void;
  onLocation: () => void;
}) {
  const nombre = nombreDe(renglon);
  const { formaFarmaceutica, categoria } = renglon;
  return (
    <TableRow>
      <TableCell>
        <p className="font-label-md text-label-md text-primary">{nombre}</p>
        <p className="text-on-surface-variant">
          {formaFarmaceutica ? `${ETIQUETA_FORMA[formaFarmaceutica]} · ${categoria}` : categoria}
        </p>
        <p className="tabular text-label-sm text-on-surface-variant">{renglon.codigo}</p>
        {pendiente && <SyncChip state="pending" className="mt-space-2xs whitespace-nowrap" />}
      </TableCell>
      <TableCell>
        <LotsList lotes={renglon.lotes} unidad={renglon.unidadInventario} />
      </TableCell>
      <TableCell>
        <div className="flex min-w-36 items-center gap-space-2xs text-on-surface">
          {renglon.ubicacion ?? <span className="text-on-surface-variant">Sin ubicación</span>}
          <IconButton
            icon="edit"
            variant="ghost"
            size="sm"
            aria-label={`Cambiar la ubicación de ${nombre}`}
            onClick={onLocation}
          />
        </div>
      </TableCell>
      <TableCell>
        <StockLevel renglon={renglon} />
      </TableCell>
      {unidad.tipo === "almacen" ? (
        <TableCell className="tabular whitespace-nowrap text-right font-semibold text-on-surface">
          {dinero(renglon.montoTotal)}
        </TableCell>
      ) : (
        <TableCell className="whitespace-nowrap">
          {renglon.requiereReceta ? "Receta médica" : "Venta libre"}
        </TableCell>
      )}
      <TableCell>
        <div className="flex items-center justify-end gap-space-xs">
          <Button
            variant="tonal"
            size="sm"
            aria-label={`Registrar movimiento de ${nombre}`}
            onClick={onMovement}
          >
            Registrar
          </Button>
          <Button asChild variant="tonal" size="sm">
            <Link
              href={RUTAS_GESTION[unidad.tipo].movimientosDe(renglon.id)}
              aria-label={`Historial de ${nombre}`}
            >
              <Icon name="history" size={18} />
            </Link>
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

/** Existencia de un producto: cantidad, estado, límites y cuándo se confirmó. */
export function StockLevel({
  renglon,
}: {
  renglon: Pick<
    RenglonInventarioDto,
    | "cantidad"
    | "cantidadVencida"
    | "minimo"
    | "maximo"
    | "unidadInventario"
    | "estadoDisponibilidad"
    | "nivelConfianza"
    | "ultimaActualizacionEn"
  >;
}) {
  const { minimo, maximo, unidadInventario } = renglon;
  const stock = ESTADO_STOCK[renglon.estadoDisponibilidad];
  const disponible = disponibleDe(renglon);
  const desactualizado = renglon.nivelConfianza === "DESACTUALIZADA";
  return (
    <div className="flex flex-col gap-1.5 py-space-2xs">
      <div className="flex items-center justify-between gap-space-sm">
        <span className="tabular font-label-md text-label-md text-on-surface">
          {conUnidad(disponible, unidadInventario)}
        </span>
        <AvailabilityPill status={stock.status} label={stock.label} size="s" />
      </div>
      {maximo !== null && <StockBar bare value={disponible} max={maximo} status={stock.status} />}
      {(minimo !== null || maximo !== null) && (
        <p className="tabular flex justify-between text-label-sm text-on-surface-variant">
          <span>{minimo !== null && `Mín. ${numero(minimo)}`}</span>
          <span>{maximo !== null && `Máx. ${numero(maximo)}`}</span>
        </p>
      )}
      {conVencidos(renglon) && (
        <p className="text-label-sm font-semibold text-error">
          Además, {conUnidad(renglon.cantidadVencida, unidadInventario)} en lotes vencidos
        </p>
      )}
      <p
        className={cn(
          "text-label-sm",
          desactualizado ? "font-semibold text-on-low-container" : "text-on-surface-variant",
        )}
      >
        {desactualizado ? "Sin confirmar desde el" : "Actualizado el"}{" "}
        {textoMomento(renglon.ultimaActualizacionEn)}
      </p>
    </div>
  );
}
