"use client";

import { cargarAlertas } from "@/features/alerts";
import { ESTADO_STOCK, nombreDe, numero } from "@/features/pharmacy/stock";
import {
  Alert,
  Button,
  Input,
  PageHeader,
  Pagination,
  SegmentedControl,
  Select,
  TableCard,
  TableEmpty,
  TableError,
  TableSkeleton,
  TableToolbar,
} from "@abasto/ui";
import { useMemo, useState } from "react";
import {
  coincideProducto,
  type FilaStock,
  faltaEnAlguna,
  filasDe,
  requiereAtencion,
  resumenPorProducto,
} from "../municipal-stock";
import { useMunicipalStock } from "../use-municipal-stock";
import { LimitsDialog } from "./limits-dialog";
import { StockByPharmacyTable, StockByProductTable } from "./stock-tables";

type Vista = "farmacia" | "medicamento";
type Estado = "todos" | "atencion" | "AGOTADO" | "BAJO_STOCK" | "DISPONIBLE";

const TODAS = "todas";
const POR_PAGINA = 15;
const ESTADOS: Record<Vista, { value: Estado; label: string }[]> = {
  farmacia: [
    { value: "todos", label: "Todos los estados" },
    { value: "atencion", label: "Requieren atención" },
    { value: "AGOTADO", label: "Agotado" },
    { value: "BAJO_STOCK", label: "Poca existencia" },
    { value: "DISPONIBLE", label: "Disponible" },
  ],
  medicamento: [
    { value: "todos", label: "Todos los medicamentos" },
    { value: "atencion", label: "Faltan en alguna farmacia" },
  ],
};

/** Stock de todas las farmacias del municipio, farmacia por farmacia o sumado por medicamento. */
export function MunicipalStockPage({ farmaciaId }: { farmaciaId?: string }) {
  const { stock, error, recargar, actualizar } = useMunicipalStock();
  const [ajuste, setAjuste] = useState<FilaStock | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>("farmacia");
  const [consulta, setConsulta] = useState("");
  const [farmacia, setFarmacia] = useState(farmaciaId ?? TODAS);
  const [estado, setEstado] = useState<Estado>("todos");
  const [paginaElegida, setPagina] = useState(1);

  const filas = useMemo(() => (stock ? filasDe(stock) : []), [stock]);
  const productos = useMemo(() => (stock ? resumenPorProducto(filas, stock) : []), [filas, stock]);
  // Un enlace viejo puede traer una farmacia que ya no es del municipio
  const farmaciaActual = stock?.farmacias.some(({ id }) => id === farmacia) ? farmacia : TODAS;

  const porFarmacia = filas.filter(
    (fila) =>
      coincideProducto(fila.producto, consulta) &&
      (farmaciaActual === TODAS || fila.farmaciaId === farmaciaActual) &&
      (estado === "todos" ||
        (estado === "atencion" ? requiereAtencion(fila) : fila.estadoDisponibilidad === estado)),
  );
  const porMedicamento = productos.filter(
    (resumen) =>
      coincideProducto(resumen.producto, consulta) &&
      (estado === "todos" || faltaEnAlguna(resumen)),
  );

  const total = vista === "farmacia" ? porFarmacia.length : porMedicamento.length;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pagina = Math.min(paginaElegida, paginas);
  const desde = (pagina - 1) * POR_PAGINA;

  function filtrar(aplicar: () => void) {
    aplicar();
    setPagina(1);
  }
  function limpiar() {
    filtrar(() => {
      setConsulta("");
      setFarmacia(TODAS);
      setEstado("todos");
    });
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Stock del municipio"
        description={
          stock
            ? `Existencias de las farmacias de ${stock.municipio}. Primero, lo que más urge reponer.`
            : "Existencias de las farmacias de tu municipio."
        }
        actions={
          <SegmentedControl<Vista>
            aria-label="Ver el stock"
            className="w-full sm:w-max [&>button]:whitespace-nowrap [&>button]:sm:px-space-md"
            value={vista}
            onValueChange={(valor) =>
              filtrar(() => {
                setVista(valor);
                setEstado("todos");
              })
            }
            items={[
              { value: "farmacia", label: "Por farmacia", icon: "storefront" },
              { value: "medicamento", label: "Por medicamento", icon: "medication" },
            ]}
          />
        }
      />
      {aviso && <Alert tone="success" title={aviso} onDismiss={() => setAviso(null)} />}
      <TableCard>
        <TableToolbar
          search={
            <Input
              type="search"
              aria-label="Buscar un medicamento"
              placeholder="Medicamento, categoría o código"
              leadingIcon="search"
              value={consulta}
              onChange={(event) => filtrar(() => setConsulta(event.target.value))}
            />
          }
          filters={
            <>
              {vista === "farmacia" && (
                <>
                  <label htmlFor="filtro-farmacia" className="sr-only">
                    Farmacia
                  </label>
                  <Select
                    id="filtro-farmacia"
                    className="w-64"
                    value={farmaciaActual}
                    onValueChange={(valor) => filtrar(() => setFarmacia(valor))}
                    options={[
                      { value: TODAS, label: "Todas las farmacias" },
                      ...(stock?.farmacias ?? []).map(({ id, nombre }) => ({
                        value: id,
                        label: nombre,
                      })),
                    ]}
                  />
                </>
              )}
              <label htmlFor="filtro-estado" className="sr-only">
                Estado
              </label>
              <Select
                id="filtro-estado"
                className="w-72"
                value={estado}
                onValueChange={(valor) => filtrar(() => setEstado(valor as Estado))}
                options={ESTADOS[vista]}
              />
            </>
          }
        />
        {error ? (
          <TableError
            title="No se pudo cargar el stock del municipio"
            description={error}
            onRetry={recargar}
          />
        ) : !stock ? (
          <TableSkeleton rows={8} />
        ) : stock.existencias.length === 0 ? (
          <TableEmpty
            title="Todavía no hay existencias"
            description={
              stock.farmacias.length === 0
                ? `No hay farmacias registradas en ${stock.municipio}.`
                : "Aparecerán cuando las farmacias registren su inventario."
            }
          />
        ) : total === 0 ? (
          <TableEmpty
            title="Nada coincide"
            description="Prueba con otro nombre o quita algún filtro."
            action={
              <Button variant="tonal" onClick={limpiar}>
                Limpiar filtros
              </Button>
            }
          />
        ) : vista === "farmacia" ? (
          <StockByPharmacyTable
            filas={porFarmacia.slice(desde, desde + POR_PAGINA)}
            onLimits={setAjuste}
          />
        ) : (
          <StockByProductTable
            productos={porMedicamento.slice(desde, desde + POR_PAGINA)}
            farmacias={stock.farmacias.length}
          />
        )}
        {!error && total > 0 && (
          <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/40 p-space-md sm:flex-row">
            <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
              {numero(desde + 1)}–{numero(Math.min(desde + POR_PAGINA, total))} de {numero(total)}
            </span>
            {paginas > 1 && (
              <Pagination page={pagina} pageCount={paginas} onPageChange={setPagina} />
            )}
          </div>
        )}
      </TableCard>
      {ajuste && (
        <LimitsDialog
          fila={ajuste}
          onClose={() => setAjuste(null)}
          onSaved={(existencia) => {
            actualizar(existencia);
            setAjuste(null);
            // El límite nuevo puede abrir o cerrar una alerta
            void cargarAlertas();
            // La fila puede cambiar de sitio: el aviso dice cómo quedó
            setAviso(
              `${nombreDe(ajuste.producto)} en ${ajuste.farmacia.nombre}: límites guardados. Estado: ${ESTADO_STOCK[existencia.estadoDisponibilidad].label}.`,
            );
          }}
        />
      )}
    </div>
  );
}
