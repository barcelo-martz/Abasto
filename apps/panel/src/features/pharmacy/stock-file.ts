import type { RenglonInventarioDto } from "@abasto/contracts";
import { nombreDe } from "./stock";

/** Lo que acepta la carga: la API también lee estos nombres con o sin acentos. */
export const COLUMNAS_CARGA = [
  { nombre: "codigo", obligatoria: true, detalle: "Código del producto en el catálogo." },
  { nombre: "lote", obligatoria: true, detalle: "Número de lote." },
  {
    nombre: "vencimiento",
    obligatoria: false,
    detalle: "Día/mes/año. Obligatorio en un lote nuevo de medicamento.",
  },
  {
    nombre: "cantidad",
    obligatoria: true,
    detalle: "Lo que hay del lote ahora mismo, no lo que entró.",
  },
  {
    nombre: "precio",
    obligatoria: false,
    detalle: "Obligatorio para añadir un producto que aún no tienes.",
  },
  { nombre: "ubicacion", obligatoria: false, detalle: "Estante o lugar donde se guarda." },
] as const;

export const TAMANO_MAXIMO_MB = 2;

const decimal = (valor: number) => String(valor).replace(".", ",");

const fecha = (iso: string | null) => {
  if (!iso) return "";
  const [anio, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${anio}`;
};

/** Excel con la configuración de Cuba separa con punto y coma y usa coma decimal. */
const celda = (valor: string) =>
  /[;"\r\n]/.test(valor) ? `"${valor.replaceAll('"', '""')}"` : valor;

/**
 * El inventario en el formato de la carga: sirve de plantilla. Lo agotado sin lotes sale con
 * el lote y la cantidad en blanco, para rellenarlos si llegó.
 */
export function inventarioACsv(renglones: RenglonInventarioDto[]): string {
  const filas = [["codigo", "nombre", "lote", "vencimiento", "cantidad", "precio", "ubicacion"]];
  for (const renglon of [...renglones].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))) {
    const comunes = {
      codigo: renglon.codigo,
      nombre: nombreDe(renglon),
      precio: decimal(renglon.precioUnitario),
      ubicacion: renglon.ubicacion ?? "",
    };
    const lotes = renglon.lotes.filter((lote) => lote.cantidad > 0);
    if (lotes.length === 0)
      filas.push([comunes.codigo, comunes.nombre, "", "", "", comunes.precio, comunes.ubicacion]);
    for (const lote of lotes)
      filas.push([
        comunes.codigo,
        comunes.nombre,
        lote.codigo,
        fecha(lote.fechaVencimiento),
        decimal(lote.cantidad),
        comunes.precio,
        comunes.ubicacion,
      ]);
  }
  // La marca BOM hace que Excel lea los acentos como UTF-8
  return "\uFEFF" + filas.map((fila) => fila.map(celda).join(";")).join("\r\n") + "\r\n";
}

export function descargar(contenido: BlobPart, nombre: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function descargarInventario(renglones: RenglonInventarioDto[]) {
  const hoy = new Date().toLocaleDateString("sv-SE");
  descargar(inventarioACsv(renglones), `existencias-${hoy}.csv`, "text/csv;charset=utf-8");
}
