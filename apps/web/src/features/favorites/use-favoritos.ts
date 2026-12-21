"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { useSesion } from "@/lib/session";
import type { FavoritosDto } from "@abasto/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type TipoFavorito = "medicamento" | "farmacia";

const CLAVE = ["cuenta", "favoritos"] as const;

/** Favoritos del ciudadano con la sesión abierta. Los cambios se ven al instante y se corrigen si la API falla. */
export function useFavoritos() {
  const sesion = useSesion();
  const esCiudadano = sesion?.usuario.rol === "CIUDADANO";
  const token = sesion?.accessToken ?? null;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: CLAVE,
    queryFn: ({ signal }) => api.cuenta.favoritos({ signal, token }),
    enabled: esCiudadano,
  });

  const cambiar = useMutation({
    mutationFn: ({ tipo, id, guardar }: { tipo: TipoFavorito; id: string; guardar: boolean }) =>
      api.cuenta.cambiarFavorito(tipo, id, guardar, { token }),
    onMutate: async ({ tipo, id, guardar }) => {
      await queryClient.cancelQueries({ queryKey: CLAVE });
      const anterior = queryClient.getQueryData<FavoritosDto>(CLAVE);
      // Quitar se refleja ya; guardar, al recargar la lista con los datos completos
      if (anterior && !guardar)
        queryClient.setQueryData<FavoritosDto>(CLAVE, {
          medicamentos:
            tipo === "medicamento"
              ? anterior.medicamentos.filter((m) => m.productoId !== id)
              : anterior.medicamentos,
          farmacias:
            tipo === "farmacia"
              ? anterior.farmacias.filter((f) => f.farmaciaId !== id)
              : anterior.farmacias,
        });
      return { anterior };
    },
    onError: (_error, _variables, contexto) => {
      if (contexto?.anterior) queryClient.setQueryData(CLAVE, contexto.anterior);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLAVE }),
  });

  const pendiente = cambiar.isPending ? cambiar.variables : undefined;
  const esFavorito = (tipo: TipoFavorito, id: string) => {
    if (pendiente && pendiente.tipo === tipo && pendiente.id === id) return pendiente.guardar;
    const datos = query.data;
    return tipo === "medicamento"
      ? (datos?.medicamentos.some((m) => m.productoId === id) ?? false)
      : (datos?.farmacias.some((f) => f.farmaciaId === id) ?? false);
  };

  return {
    haySesion: sesion !== null,
    esCiudadano,
    query,
    esFavorito,
    alternar: (tipo: TipoFavorito, id: string) =>
      cambiar.mutate({ tipo, id, guardar: !esFavorito(tipo, id) }),
    error: cambiar.isError,
    /** A dónde ir para iniciar sesión y volver aquí después. */
    iniciarSesion: () =>
      `${RUTAS.login}?volver=${encodeURIComponent(window.location.pathname + window.location.search)}`,
  };
}
