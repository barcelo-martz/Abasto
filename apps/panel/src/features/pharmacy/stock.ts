import { sinAcentos } from "@/lib/text";
import type {
  EstadoDisponibilidad,
  LoteDto,
  RenglonInventarioDto,
  TipoMovimiento,
  UnidadInventario,
} from "@abasto/contracts";
import type { Availability } from "@abasto/ui";

/** A partir de cuántos días se avisa de que un lote está por vencer. */
export const DIAS_AVISO_VENCIMIENTO = 30;

export const ESTADO_STOCK: Record<EstadoDisponibilidad, { label: string; status: Availability }> = {
  DISPONIBLE: { label: "Disponible", status: "available" },
  BAJO_STOCK: { label: "Poca existencia", status: "low" },
  AGOTADO: { label: "Agotado", status: "out" },
  SIN_INFORMACION: { label: "Sin información", status: "unknown" },
};

const UNIDADES: Record<UnidadInventario, [singular: string, plural: string]> = {
  UNIDAD: ["unidad", "unidades"],
  TABLETA: ["tableta", "tabletas"],
  CAPSULA: ["cápsula", "cápsulas"],
  FRASCO: ["frasco", "frascos"],
  TUBO: ["tubo", "tubos"],
  AMPOLLETA: ["ampolleta", "ampolletas"],
  SOBRE: ["sobre", "sobres"],
  CAJA: ["caja", "cajas"],
  BLISTER: ["blíster", "blísteres"],
};

export const MOVIMIENTO: Record<TipoMovimiento, { label: string; icono: string; signo: 1 | -1 }> = {
  CARGA_INICIAL: { label: "Alta en el inventario", icono: "add_box", signo: 1 },
  ENTRADA_DISTRIBUCION: { label: "Entrada de mercancía", icono: "input", signo: 1 },
  ENTRADA_TRASLADO: { label: "Entrada por traslado", icono: "local_shipping", signo: 1 },
  SALIDA_TRASLADO: { label: "Salida por traslado", icono: "local_shipping", signo: -1 },
  SALIDA_DISPENSACION: { label: "Dispensación", icono: "outpatient_med", signo: -1 },
  SALIDA_DISTRIBUCION: { label: "Salida por distribución", icono: "output", signo: -1 },
  AJUSTE_POSITIVO: { label: "Ajuste a favor", icono: "add_circle", signo: 1 },
  AJUSTE_NEGATIVO: { label: "Ajuste en contra", icono: "do_not_disturb_on", signo: -1 },
  BAJA: { label: "Baja", icono: "delete", signo: -1 },
};

const formatoNumero = new Intl.NumberFormat("es-CU", { maximumFractionDigits: 2 });
export const numero = (valor: number) => formatoNumero.format(valor);
const formatoDinero = new Intl.NumberFormat("es-CU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const dinero = (valor: number) => `${formatoDinero.format(valor)} CUP`;
export const conSigno = (valor: number) => (valor > 0 ? `+${numero(valor)}` : numero(valor));
export const conUnidad = (cantidad: number, unidad: UnidadInventario) =>
  `${numero(cantidad)} ${UNIDADES[unidad][cantidad === 1 ? 0 : 1]}`;

export const nombreDe = ({
  nombre,
  concentracion,
}: Pick<RenglonInventarioDto, "nombre" | "concentracion">) =>
  concentracion && !nombre.includes(concentracion) ? `${nombre} ${concentracion}` : nombre;

const fechaCuba = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Havana" });
/** Fecha de hoy en Cuba como AAAA-MM-DD, igual que los vencimientos de la API. */
export const hoyEnCuba = () => fechaCuba.format(new Date());

const MS_POR_DIA = 86_400_000;
export const diasHasta = (fecha: string) =>
  Math.round((Date.parse(fecha) - Date.parse(hoyEnCuba())) / MS_POR_DIA);

const diaCorto = new Intl.DateTimeFormat("es-CU", { dateStyle: "medium", timeZone: "UTC" });
const momento = new Intl.DateTimeFormat("es-CU", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Havana",
});
export const textoMomento = (fechaIso: string) => momento.format(new Date(fechaIso));

export const loteVencePronto = ({ fechaVencimiento, vencido }: LoteDto) =>
  !vencido && fechaVencimiento !== null && diasHasta(fechaVencimiento) <= DIAS_AVISO_VENCIMIENTO;

export function textoVencimiento({ fechaVencimiento }: Pick<LoteDto, "fechaVencimiento">) {
  if (fechaVencimiento === null) return "Sin fecha de vencimiento";
  const fecha = diaCorto.format(new Date(fechaVencimiento));
  const dias = diasHasta(fechaVencimiento);
  if (dias < 0) return `Venció el ${fecha}`;
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  return dias <= DIAS_AVISO_VENCIMIENTO ? `Vence en ${dias} días` : `Vence el ${fecha}`;
}

export const porVencer = (renglon: RenglonInventarioDto) => renglon.lotes.some(loteVencePronto);
export const conVencidos = (renglon: Pick<RenglonInventarioDto, "cantidadVencida">) =>
  renglon.cantidadVencida > 0;
/** Lo que se puede entregar: los lotes vencidos siguen en el estante, pero no cuentan. */
export const disponibleDe = (renglon: Pick<RenglonInventarioDto, "cantidad" | "cantidadVencida">) =>
  renglon.cantidad - renglon.cantidadVencida;

/** Para ordenar: cuanto menor, más urge reponer. */
export function urgencia(
  renglon: Pick<
    RenglonInventarioDto,
    "cantidad" | "cantidadVencida" | "estadoDisponibilidad" | "minimo"
  >,
) {
  const disponible = disponibleDe(renglon);
  if (disponible <= 0) return 0;
  if (renglon.estadoDisponibilidad === "BAJO_STOCK")
    return renglon.minimo ? disponible / renglon.minimo : 1;
  return 2 + disponible / (renglon.minimo || 1);
}

/** Los lotes llegan ordenados por vencimiento: el primero con fecha es el que vence antes. */
export const primerVencimiento = (renglon: RenglonInventarioDto) =>
  renglon.lotes.find((lote) => lote.fechaVencimiento)?.fechaVencimiento ?? "9999-12-31";

export function coincide(renglon: RenglonInventarioDto, consulta: string) {
  const texto = [nombreDe(renglon), renglon.codigo, ...renglon.lotes.map((lote) => lote.codigo)];
  return sinAcentos(texto.join(" ")).includes(sinAcentos(consulta.trim()));
}

export function resumir(inventario: RenglonInventarioDto[]) {
  const contar = (estado: EstadoDisponibilidad) =>
    inventario.filter((renglon) => renglon.estadoDisponibilidad === estado).length;
  return {
    total: inventario.length,
    disponibles: contar("DISPONIBLE"),
    pocaExistencia: contar("BAJO_STOCK"),
    agotados: contar("AGOTADO"),
    porVencer: inventario.filter(porVencer).length,
    vencidos: inventario.filter(conVencidos).length,
  };
}
