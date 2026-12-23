/** Una distancia corta en metros y una larga en kilómetros. */
export const kilometros = (metros: number) =>
  metros < 1000 ? `${Math.round(metros)} m` : `${(metros / 1000).toFixed(1)} km`;

/** Un tiempo a pie redondeado: «8 min», «1 h 5 min». */
export function minutos(segundos: number) {
  const total = Math.max(1, Math.round(segundos / 60));
  if (total < 60) return `${total} min`;
  const resto = total % 60;
  return resto === 0 ? `${Math.floor(total / 60)} h` : `${Math.floor(total / 60)} h ${resto} min`;
}
