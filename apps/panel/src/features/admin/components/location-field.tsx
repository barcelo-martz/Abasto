"use client";

import { leerCoordenada, unidadFormSchema, type UnidadFormValues } from "@abasto/contracts";
import { Field, Input, Spinner } from "@abasto/ui";
import dynamic from "next/dynamic";
import {
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";

const LocationLeafletMap = dynamic(() => import("./location-leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <Spinner label="Cargando el mapa" />
    </div>
  ),
});

const { latitud: esquemaLatitud, longitud: esquemaLongitud } = unidadFormSchema.shape;

/** Se marca en el mapa o se escribe: los campos sirven también sin ratón o sin conexión al mapa. */
export function LocationField({
  control,
  register,
  setValue,
  errores,
}: {
  control: Control<UnidadFormValues>;
  register: UseFormRegister<UnidadFormValues>;
  setValue: UseFormSetValue<UnidadFormValues>;
  errores: FieldErrors<UnidadFormValues>;
}) {
  const [latitud, longitud] = useWatch({ control, name: ["latitud", "longitud"] });
  const valido =
    esquemaLatitud.safeParse(latitud).success && esquemaLongitud.safeParse(longitud).success;

  return (
    <div className="flex flex-col gap-space-md">
      <p className="font-body-sm text-body-sm text-on-surface-variant">
        Pulsa en el mapa el lugar exacto de la unidad.
      </p>
      <div className="isolate h-80 overflow-hidden rounded-xl bg-surface-container">
        <LocationLeafletMap
          punto={
            valido ? { latitud: leerCoordenada(latitud), longitud: leerCoordenada(longitud) } : null
          }
          onElegir={(punto) => {
            const opciones = { shouldDirty: true, shouldValidate: true };
            setValue("latitud", punto.latitud.toFixed(6), opciones);
            setValue("longitud", punto.longitud.toFixed(6), opciones);
          }}
        />
      </div>
      <div className="grid gap-space-md sm:grid-cols-2">
        <Field label="Latitud" required error={errores.latitud?.message}>
          <Input {...register("latitud")} placeholder="23.1385" autoComplete="off" />
        </Field>
        <Field label="Longitud" required error={errores.longitud?.message}>
          <Input {...register("longitud")} placeholder="-82.3995" autoComplete="off" />
        </Field>
      </div>
    </div>
  );
}
