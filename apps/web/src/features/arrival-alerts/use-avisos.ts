"use client";

import { api } from "@/lib/api";
import { useSesion } from "@/lib/session";
import type { AvisoLlegadaDto } from "@abasto/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const CLAVE_AVISOS = ["cuenta", "avisos"] as const;

/** Los «avísame cuando llegue» del ciudadano con la sesión abierta. */
export function useAvisos() {
  const sesion = useSesion();
  const esCiudadano = sesion?.usuario.rol === "CIUDADANO";
  const token = sesion?.accessToken ?? null;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: CLAVE_AVISOS,
    queryFn: ({ signal }) => api.cuenta.avisos({ signal, token }),
    enabled: esCiudadano,
  });

  const crear = useMutation({
    mutationFn: (datos: { productoId: string; municipioId: string | null }) =>
      api.cuenta.crearAviso(datos, { token }),
    onSuccess: (aviso) =>
      queryClient.setQueryData<AvisoLlegadaDto[]>(CLAVE_AVISOS, (antes = []) => [
        aviso,
        ...antes.filter((a) => a.id !== aviso.id),
      ]),
  });

  const cancelar = useMutation({
    mutationFn: (id: string) => api.cuenta.cancelarAviso(id, { token }),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: CLAVE_AVISOS });
      const anterior = queryClient.getQueryData<AvisoLlegadaDto[]>(CLAVE_AVISOS);
      if (anterior)
        queryClient.setQueryData(
          CLAVE_AVISOS,
          anterior.filter((a) => a.id !== id),
        );
      return { anterior };
    },
    onError: (_error, _id, contexto) => {
      if (contexto?.anterior) queryClient.setQueryData(CLAVE_AVISOS, contexto.anterior);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLAVE_AVISOS }),
  });

  /** El aviso que espera ese medicamento en ese ámbito, si lo hay. */
  const esperando = (productoId: string, municipioId: string | null) =>
    query.data?.find(
      (a) => a.activo && a.productoId === productoId && a.municipioId === municipioId,
    );

  return { haySesion: sesion !== null, esCiudadano, query, crear, cancelar, esperando };
}
