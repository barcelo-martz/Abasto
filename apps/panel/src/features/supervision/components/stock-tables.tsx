import { UnitStatus } from "@/features/admin/components/unit-status";
import { StockLevel } from "@/features/pharmacy/components/inventory-row";
import { conUnidad, nombreDe, numero } from "@/features/pharmacy/stock";
import type { FarmaciaMunicipalDto, ProductoMunicipalDto } from "@abasto/contracts";
import { Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@abasto/ui";
import { faltaEnAlguna, type FilaStock, type ResumenProducto } from "../municipal-stock";

const TONO = { AGOTADO: "out", BAJO_STOCK: "low" } as const;
const tonoDe = ({ estadoDisponibilidad: estado }: FilaStock) =>
  estado === "AGOTADO" || estado === "BAJO_STOCK" ? TONO[estado] : "default";

function Producto({ producto }: { producto: ProductoMunicipalDto }) {
  return (
    <>
      <p className="font-label-md text-label-md text-primary">{nombreDe(producto)}</p>
      <p className="text-on-surface-variant">{producto.categoria}</p>
      <p className="tabular text-label-sm text-on-surface-variant">{producto.codigo}</p>
    </>
  );
}

export function StockByPharmacyTable({
  filas,
  onLimits,
}: {
  filas: FilaStock[];
  onLimits: (fila: FilaStock) => void;
}) {
  return (
    <Table className="min-w-[56rem]">
      <TableHeader>
        <tr>
          <TableHead>Medicamento</TableHead>
          <TableHead>Farmacia</TableHead>
          <TableHead className="w-80">Existencia</TableHead>
          <TableHead>
            <span className="sr-only">Acciones</span>
          </TableHead>
        </tr>
      </TableHeader>
      <TableBody>
        {filas.map((fila) => (
          <TableRow key={`${fila.farmaciaId}-${fila.productoId}`} tone={tonoDe(fila)}>
            <TableCell>
              <Producto producto={fila.producto} />
            </TableCell>
            <TableCell>
              <p className="text-on-surface">{fila.farmacia.nombre}</p>
              <p className="tabular text-label-sm text-on-surface-variant">
                {fila.farmacia.codigo}
              </p>
              {fila.farmacia.estado !== "ACTIVA" && <UnitStatus estado={fila.farmacia.estado} />}
            </TableCell>
            <TableCell>
              <StockLevel renglon={{ ...fila, unidadInventario: fila.producto.unidadInventario }} />
            </TableCell>
            <TableCell className="text-right">
              <Button
                variant="tonal"
                size="sm"
                className="whitespace-nowrap"
                aria-label={`Ajustar el mínimo y el máximo de ${nombreDe(fila.producto)} en ${fila.farmacia.nombre}`}
                onClick={() => onLimits(fila)}
              >
                Ajustar límites
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function StockByProductTable({
  productos,
  farmacias,
}: {
  productos: ResumenProducto[];
  farmacias: number;
}) {
  return (
    <Table className="min-w-[56rem]">
      <TableHeader>
        <tr>
          <TableHead>Medicamento</TableHead>
          <TableHead className="text-right">Disponible</TableHead>
          <TableHead className="text-right">Farmacias que lo tienen</TableHead>
          <TableHead className="w-[26rem]">Dónde falta</TableHead>
        </tr>
      </TableHeader>
      <TableBody>
        {productos.map((resumen) => {
          const { producto, disponible, conExistencia } = resumen;
          return (
            <TableRow
              key={producto.id}
              tone={disponible === 0 ? "out" : faltaEnAlguna(resumen) ? "low" : "default"}
            >
              <TableCell>
                <Producto producto={producto} />
              </TableCell>
              <TableCell className="tabular whitespace-nowrap text-right font-semibold text-on-surface">
                {conUnidad(disponible, producto.unidadInventario)}
              </TableCell>
              <TableCell className="tabular text-right">
                {numero(conExistencia)} de {numero(farmacias)}
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1 py-space-2xs">
                  <Faltantes titulo="Agotado" farmacias={resumen.agotado} />
                  <Faltantes titulo="Poca existencia" farmacias={resumen.pocaExistencia} />
                  <Faltantes titulo="No lo tienen registrado" farmacias={resumen.sinRegistrar} />
                  {!faltaEnAlguna(resumen) && resumen.sinRegistrar.length === 0 && (
                    <span className="text-on-surface-variant">En ninguna</span>
                  )}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function Faltantes({ titulo, farmacias }: { titulo: string; farmacias: FarmaciaMunicipalDto[] }) {
  if (farmacias.length === 0) return null;
  return (
    <p className="text-on-surface">
      <span className="font-semibold">{titulo}:</span>{" "}
      {farmacias.map(({ nombre }) => nombre).join(", ")}
    </p>
  );
}
