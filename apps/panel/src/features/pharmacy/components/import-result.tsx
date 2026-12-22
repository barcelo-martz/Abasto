import type {
  CambioImportacionDto,
  FilaRechazadaDto,
  ResultadoImportacionDto,
} from "@abasto/contracts";
import {
  Icon,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@abasto/ui";
import { conSigno, numero } from "../stock";

function Cifra({
  valor,
  texto,
  icono,
  tono,
}: {
  valor: number;
  texto: string;
  icono: string;
  tono: string;
}) {
  return (
    <div className="flex items-center gap-space-sm rounded-2xl bg-surface-container-lowest p-space-md shadow-card">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tono}`}>
        <Icon name={icono} size={20} />
      </span>
      <div>
        <p className="tabular font-headline-md text-headline-md text-on-surface">{numero(valor)}</p>
        <p className="font-body-sm text-body-sm text-on-surface-variant">{texto}</p>
      </div>
    </div>
  );
}

export function ImportSummary({ resultado }: { resultado: ResultadoImportacionDto }) {
  return (
    <div className="grid gap-space-sm sm:grid-cols-2 xl:grid-cols-4">
      <Cifra
        valor={resultado.totalFilas}
        texto="Filas leídas"
        icono="table_rows"
        tono="bg-surface-container-high text-primary"
      />
      <Cifra
        valor={resultado.cambios.length}
        texto={resultado.aplicada ? "Lotes actualizados" : "Lotes que cambiarán"}
        icono="sync_alt"
        tono="bg-secondary-container text-on-secondary-container"
      />
      <Cifra
        valor={resultado.sinCambios}
        texto="Ya coincidían"
        icono="check"
        tono="bg-surface-container-high text-on-surface-variant"
      />
      <Cifra
        valor={resultado.rechazadas.length}
        texto="Filas rechazadas"
        icono="error"
        tono={
          resultado.rechazadas.length > 0
            ? "bg-error-container text-error"
            : "bg-surface-container-high text-on-surface-variant"
        }
      />
    </div>
  );
}

export function RejectedRows({
  filas,
  titulo = "Filas rechazadas",
}: {
  filas: FilaRechazadaDto[];
  titulo?: string;
}) {
  return (
    <TableCard>
      <div className="border-b border-outline-variant/40 p-space-md">
        <div>
          <h2 className="flex items-center gap-space-xs font-headline-sm text-headline-sm text-error">
            <Icon name="error" size={20} />
            {titulo}
          </h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            No se aplican. Corrígelas en el archivo y vuelve a cargarlo: lo que ya coincide no se
            duplica.
          </p>
        </div>
      </div>
      <Table className="min-w-[40rem]">
        <TableHeader>
          <tr>
            <TableHead className="w-20 text-right">Fila</TableHead>
            <TableHead>Código</TableHead>
            <TableHead>Lote</TableHead>
            <TableHead>Causa</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {filas.map((fila) => (
            <TableRow key={`${fila.fila}-${fila.causa}`} tone="out">
              <TableCell className="tabular text-right font-semibold">{fila.fila}</TableCell>
              <TableCell className="tabular">{fila.codigo ?? "—"}</TableCell>
              <TableCell className="tabular">{fila.lote ?? "—"}</TableCell>
              <TableCell className="text-on-surface">{fila.causa}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}

function Etiqueta({ children }: { children: string }) {
  return (
    <span className="rounded-full bg-secondary-container px-2 py-0.5 font-label-sm text-label-sm text-on-secondary-container">
      {children}
    </span>
  );
}

export function ChangedRows({
  cambios,
  aplicada,
}: {
  cambios: CambioImportacionDto[];
  aplicada: boolean;
}) {
  return (
    <TableCard>
      <div className="border-b border-outline-variant/40 p-space-md">
        <h2 className="font-headline-sm text-headline-sm text-primary">
          {aplicada ? "Lo que se actualizó" : "Lo que cambiará"}
        </h2>
      </div>
      <Table className="min-w-[44rem]">
        <TableHeader>
          <tr>
            <TableHead className="w-20 text-right">Fila</TableHead>
            <TableHead>Producto</TableHead>
            <TableHead>Lote</TableHead>
            <TableHead className="text-right">Existencia</TableHead>
            <TableHead className="text-right">Diferencia</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {cambios.map((cambio) => (
            <TableRow key={cambio.fila}>
              <TableCell className="tabular text-right text-on-surface-variant">
                {cambio.fila}
              </TableCell>
              <TableCell>
                <p className="font-label-md text-label-md text-primary">{cambio.nombre}</p>
                <p className="tabular flex flex-wrap items-center gap-space-xs text-on-surface-variant">
                  {cambio.codigo}
                  {cambio.productoNuevo && <Etiqueta>Nuevo en el inventario</Etiqueta>}
                </p>
              </TableCell>
              <TableCell className="tabular">
                <span className="flex flex-wrap items-center gap-space-xs">
                  {cambio.lote}
                  {cambio.loteNuevo && !cambio.productoNuevo && <Etiqueta>Lote nuevo</Etiqueta>}
                </span>
              </TableCell>
              <TableCell className="tabular whitespace-nowrap text-right">
                {numero(cambio.anterior)} →{" "}
                <strong className="text-on-surface">{numero(cambio.nueva)}</strong>
              </TableCell>
              <TableCell
                className={`tabular text-right font-semibold ${cambio.nueva > cambio.anterior ? "text-secondary" : "text-error"}`}
              >
                {conSigno(cambio.nueva - cambio.anterior)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
