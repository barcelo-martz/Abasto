/**
 * Estado de la conexión con la API. `navigator.onLine` solo dice si hay red, no si el servidor responde:
 * por eso también cuenta el resultado de cada petición.
 */
let enLinea = typeof navigator === "undefined" || navigator.onLine;
const oyentes = new Set<() => void>();

export const hayConexion = () => enLinea;

export function informarConexion(conectado: boolean) {
  if (enLinea === conectado) return;
  enLinea = conectado;
  oyentes.forEach((avisar) => avisar());
}

export function alCambiarConexion(avisar: () => void) {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}
