/** Para comparar textos sin que importen tildes ni mayúsculas. */
export const sinAcentos = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
