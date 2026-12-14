import type { RenglonInventarioDto, UnidadGestion } from "@abasto/contracts";
import type { Operacion } from "./types";

const PREFIJO_OPERACION = "abasto.panel.operacion.";
const PREFIJO_INVENTARIO = "abasto.panel.inventario.";

const oyentes = new Set<() => void>();
const SIN_OPERACIONES: Operacion[] = [];
let operaciones: Operacion[] | null = null;
/** Última versión del servidor de cada inventario, sin los cambios pendientes. */
const inventarios = new Map<string, RenglonInventarioDto[]>();

const clavesDe = (prefijo: string) =>
  Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "").filter((clave) =>
    clave.startsWith(prefijo),
  );

function avisar() {
  operaciones = null;
  oyentes.forEach((oyente) => oyente());
}

/** Avisa de los cambios de esta pestaña y de las demás. */
export function alCambiarAlmacen(oyente: () => void) {
  oyentes.add(oyente);
  if (oyentes.size === 1) window.addEventListener("storage", alCambiarOtraPestana);
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) window.removeEventListener("storage", alCambiarOtraPestana);
  };
}

function alCambiarOtraPestana({ key }: StorageEvent) {
  if (key?.startsWith(PREFIJO_INVENTARIO)) inventarios.delete(key);
  else if (key !== null && !key.startsWith(PREFIJO_OPERACION)) return;
  avisar();
}

/** Todas las operaciones del dispositivo, en el orden en que se registraron. */
export function leerOperaciones(): Operacion[] {
  if (operaciones) return operaciones;
  const leidas: Operacion[] = [];
  for (const clave of clavesDe(PREFIJO_OPERACION)) {
    try {
      leidas.push(JSON.parse(localStorage.getItem(clave) ?? "") as Operacion);
    } catch {
      // Una entrada ilegible no debe impedir enviar las demás
    }
  }
  operaciones =
    leidas.length === 0
      ? SIN_OPERACIONES
      : leidas.sort((a, b) => a.orden - b.orden || a.registradaEn.localeCompare(b.registradaEn));
  return operaciones;
}

export const sinOperaciones = () => SIN_OPERACIONES;

/**
 * Cada operación tiene su propia clave: dos pestañas pueden guardar a la vez sin pisarse.
 * Si el navegador no puede guardarla, falla: no se puede decir que quedó guardada.
 */
export function guardarOperacion(operacion: Omit<Operacion, "orden">) {
  // Se vuelve a leer: otra pestaña pudo guardar sin que el aviso haya llegado todavía
  operaciones = null;
  const orden = (leerOperaciones().at(-1)?.orden ?? 0) + 1;
  escribirOperacion({ ...operacion, orden });
}

export function marcarRechazo(operacion: Operacion, rechazo: string | undefined) {
  escribirOperacion({ ...operacion, rechazo });
}

function escribirOperacion(operacion: Operacion) {
  try {
    localStorage.setItem(PREFIJO_OPERACION + operacion.id, JSON.stringify(operacion));
  } catch {
    throw new Error(
      "Este dispositivo no tiene espacio para guardar el cambio. Anótalo y regístralo cuando haya conexión.",
    );
  }
  avisar();
}

export function quitarOperacion(id: string) {
  localStorage.removeItem(PREFIJO_OPERACION + id);
  avisar();
}

const claveInventario = ({ tipo, id }: UnidadGestion) => `${PREFIJO_INVENTARIO}${tipo}.${id}`;

export function leerInventario(unidad: UnidadGestion): RenglonInventarioDto[] | null {
  const clave = claveInventario(unidad);
  const enMemoria = inventarios.get(clave);
  if (enMemoria) return enMemoria;
  try {
    const guardado = JSON.parse(localStorage.getItem(clave) ?? "null") as
      RenglonInventarioDto[] | null;
    if (guardado) inventarios.set(clave, guardado);
    return guardado;
  } catch {
    return null;
  }
}

export function guardarInventario(unidad: UnidadGestion, renglones: RenglonInventarioDto[]) {
  const clave = claveInventario(unidad);
  inventarios.set(clave, renglones);
  try {
    localStorage.setItem(clave, JSON.stringify(renglones));
  } catch {
    // Sin espacio para la copia se sigue trabajando; una versión vieja sería peor que ninguna
    localStorage.removeItem(clave);
  }
  avisar();
}

const porNombre = (a: RenglonInventarioDto, b: RenglonInventarioDto) =>
  a.nombre.localeCompare(b.nombre, "es") || a.codigo.localeCompare(b.codigo);

/** Reemplaza o agrega en la copia los renglones que devolvió la API tras un cambio. */
export function actualizarInventario(unidad: UnidadGestion, nuevos: RenglonInventarioDto[]) {
  const actual = leerInventario(unidad);
  // Sin una copia completa, guardar solo estos renglones la haría pasar por todo el inventario
  if (!actual) return;
  const porId = new Map(actual.map((renglon) => [renglon.id, renglon]));
  for (const nuevo of nuevos) porId.set(nuevo.id, nuevo);
  guardarInventario(unidad, [...porId.values()].sort(porNombre));
}

/** Al salir no se deja el inventario en un equipo compartido. Los cambios sin enviar se conservan. */
export function olvidarInventarios() {
  for (const clave of clavesDe(PREFIJO_INVENTARIO)) localStorage.removeItem(clave);
  inventarios.clear();
  avisar();
}
