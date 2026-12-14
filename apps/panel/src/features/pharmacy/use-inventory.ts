"use client";

import { afecta } from "@/features/sync/apply";
import { hayConexion } from "@/features/sync/connection";
import { actualizarInventario, alCambiarAlmacen, leerInventario } from "@/features/sync/store";
import { cargarInventario, conPendientes } from "@/features/sync/synchronizer";
import { useCola, useEnLinea } from "@/features/sync/use-sync";
import { mensajeDeError } from "@/lib/errors";
import type { RenglonInventarioDto } from "@abasto/contracts";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useUnidad } from "./use-unit";

/**
 * Inventario de la farmacia o el almacén de la sesión, con los cambios sin enviar ya sumados.
 * Sin conexión se usa la copia del dispositivo. `renglones` es null mientras carga la primera vez.
 */
export function useInventory() {
  const unidad = useUnidad();
  const enLinea = useEnLinea();
  const { pendientes } = useCola();
  const copia = useSyncExternalStore(
    alCambiarAlmacen,
    () => (unidad ? leerInventario(unidad) : null),
    () => null,
  );
  const [cargado, setCargado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!unidad) return;
    // Sin conexión y con copia no hay nada que pedir; al volver, este efecto se repite
    if (!enLinea && leerInventario(unidad)) return;
    let cancelado = false;
    cargarInventario(unidad)
      .then(() => {
        if (cancelado) return;
        setCargado(true);
        setFallo(null);
      })
      .catch((e: unknown) => {
        if (!cancelado && (hayConexion() || !leerInventario(unidad))) setFallo(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [unidad, intento, enLinea]);

  const recargar = useCallback(() => {
    setFallo(null);
    setIntento((n) => n + 1);
  }, []);

  /** Reemplaza o agrega los renglones que devolvió la API tras un cambio. */
  const actualizar = useCallback(
    (nuevos: RenglonInventarioDto[]) => {
      if (unidad) actualizarInventario(unidad, nuevos);
    },
    [unidad],
  );

  const propias = useMemo(
    () => pendientes.filter((operacion) => operacion.unidad.id === unidad?.id),
    [pendientes, unidad],
  );
  const renglones = useMemo(
    () => (copia && (cargado || !enLinea) ? conPendientes(copia, propias) : null),
    [cargado, copia, enLinea, propias],
  );
  const pendienteDeEnviar = useCallback(
    (renglon: RenglonInventarioDto) => propias.some((operacion) => afecta(operacion, renglon)),
    [propias],
  );

  // Con la copia a la vista, un fallo de conexión ya lo cuenta el aviso general
  const error = renglones && !enLinea ? null : fallo;
  return { unidad, renglones, error, recargar, actualizar, pendienteDeEnviar };
}
