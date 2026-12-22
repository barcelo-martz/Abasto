"use client";

import { useSyncExternalStore } from "react";

export interface MedicamentoEnLista {
  id: string;
  nombre: string;
  concentracion: string | null;
}

/** La lista que se está armando. Vive en el navegador: sin sesión no se pierde al recargar. */
export interface ListaEnCurso {
  medicamentos: MedicamentoEnLista[];
  /** La lista guardada en la cuenta de la que viene, para guardar los cambios sobre ella. */
  guardadaId: string | null;
  nombre: string;
}

const CLAVE = "abasto.lista";
const EVENTO = "abasto:lista";
export const MAXIMO = 15;
const VACIA: ListaEnCurso = { medicamentos: [], guardadaId: null, nombre: "" };

let cache: { texto: string | null; lista: ListaEnCurso } = { texto: null, lista: VACIA };

function leer(): ListaEnCurso {
  const texto = localStorage.getItem(CLAVE);
  if (texto === cache.texto) return cache.lista;
  let lista = VACIA;
  try {
    if (texto) lista = { ...VACIA, ...(JSON.parse(texto) as Partial<ListaEnCurso>) };
  } catch {
    localStorage.removeItem(CLAVE);
  }
  cache = { texto, lista };
  return lista;
}

export function guardarEnCurso(lista: ListaEnCurso) {
  localStorage.setItem(CLAVE, JSON.stringify(lista));
  window.dispatchEvent(new Event(EVENTO));
}

function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

export const useListaEnCurso = () => useSyncExternalStore(suscribir, leer, () => VACIA);

export function anadirALista(medicamento: MedicamentoEnLista) {
  const lista = leer();
  if (
    lista.medicamentos.some((m) => m.id === medicamento.id) ||
    lista.medicamentos.length >= MAXIMO
  )
    return;
  guardarEnCurso({ ...lista, medicamentos: [...lista.medicamentos, medicamento] });
}

export function quitarDeLista(id: string) {
  const lista = leer();
  guardarEnCurso({ ...lista, medicamentos: lista.medicamentos.filter((m) => m.id !== id) });
}

export function empezarLista() {
  guardarEnCurso(VACIA);
}
