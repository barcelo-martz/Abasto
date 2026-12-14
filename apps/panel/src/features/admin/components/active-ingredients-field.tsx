"use client";

import type { ProductoFormValues } from "@abasto/contracts";
import { Button, Field, IconButton, Input } from "@abasto/ui";
import {
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";

const LISTA = "principios-activos";
export const PRINCIPIO_VACIO = { nombre: "", cantidad: "", unidad: "mg" };

export function ActiveIngredientsField({
  control,
  register,
  errores,
  sugerencias,
}: {
  control: Control<ProductoFormValues>;
  register: UseFormRegister<ProductoFormValues>;
  errores: FieldErrors<ProductoFormValues>["principiosActivos"];
  sugerencias: string[];
}) {
  const { fields, append, remove } = useFieldArray({ control, name: "principiosActivos" });
  const error = errores?.root?.message ?? errores?.message;

  return (
    <fieldset className="flex flex-col gap-space-md">
      <legend className="mb-space-sm font-label-md text-label-md text-on-surface">
        Principios activos
        <span aria-hidden="true" className="ml-0.5 text-error">
          *
        </span>
      </legend>
      <datalist id={LISTA}>
        {sugerencias.map((nombre) => (
          <option key={nombre} value={nombre} />
        ))}
      </datalist>
      {fields.map((fila, i) => (
        <div
          key={fila.id}
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-space-sm sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
        >
          <Field
            label="Nombre"
            error={errores?.[i]?.nombre?.message}
            className="col-span-3 sm:col-span-1"
          >
            <Input
              {...register(`principiosActivos.${i}.nombre`)}
              list={LISTA}
              placeholder="Ej. Paracetamol"
              autoComplete="off"
            />
          </Field>
          <Field label="Cantidad" error={errores?.[i]?.cantidad?.message}>
            <Input
              {...register(`principiosActivos.${i}.cantidad`)}
              inputMode="decimal"
              placeholder="500"
            />
          </Field>
          <Field label="Unidad" error={errores?.[i]?.unidad?.message}>
            <Input {...register(`principiosActivos.${i}.unidad`)} placeholder="mg" />
          </Field>
          <IconButton
            type="button"
            icon="close"
            variant="ghost"
            aria-label={`Quitar el principio activo ${i + 1}`}
            title="Quitar"
            onClick={() => remove(i)}
            className="mt-7"
          />
        </div>
      ))}
      {error && (
        <p role="alert" className="font-label-sm text-label-sm text-error">
          {error}
        </p>
      )}
      <Button
        type="button"
        variant="tonal"
        size="sm"
        leadingIcon="add"
        onClick={() => append(PRINCIPIO_VACIO)}
        className="self-start"
      >
        Añadir principio activo
      </Button>
    </fieldset>
  );
}
