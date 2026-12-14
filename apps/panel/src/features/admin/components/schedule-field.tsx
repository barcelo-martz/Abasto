"use client";

import type { UnidadFormValues } from "@abasto/contracts";
import { Input, Switch } from "@abasto/ui";
import {
  Controller,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";
import { ETIQUETA_DIA } from "../units";

export function ScheduleField({
  control,
  register,
  errores,
}: {
  control: Control<UnidadFormValues>;
  register: UseFormRegister<UnidadFormValues>;
  errores: FieldErrors<UnidadFormValues>["horarios"];
}) {
  const publica = useWatch({ control, name: "publicaHorario" });
  const horarios = useWatch({ control, name: "horarios" });

  return (
    <div className="flex flex-col gap-space-md">
      <Controller
        control={control}
        name="publicaHorario"
        render={({ field }) => (
          <Switch
            label="Publicar el horario"
            description="Sin horario, la farmacia no aparece al filtrar por «abierta ahora»."
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />
      {publica && (
        <ul className="divide-y divide-outline-variant/40">
          {horarios.map(({ diaSemana, abierto }, i) => {
            const dia = ETIQUETA_DIA[diaSemana];
            const error = errores?.[i]?.abreA?.message;
            return (
              <li key={diaSemana} className="py-space-sm">
                <div className="flex min-h-12 flex-wrap items-center gap-space-md">
                  <Controller
                    control={control}
                    name={`horarios.${i}.abierto`}
                    render={({ field }) => (
                      <Switch
                        label={dia}
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className="w-40"
                      />
                    )}
                  />
                  {abierto ? (
                    <div className="flex items-center gap-space-sm">
                      <Input
                        {...register(`horarios.${i}.abreA`)}
                        type="time"
                        aria-label={`${dia}: abre a las`}
                        state={error ? "error" : "default"}
                      />
                      <span className="text-on-surface-variant">a</span>
                      <Input
                        {...register(`horarios.${i}.cierraA`)}
                        type="time"
                        aria-label={`${dia}: cierra a las`}
                        state={error ? "error" : "default"}
                      />
                    </div>
                  ) : (
                    <span className="font-body-md text-body-md text-on-surface-variant">
                      Cerrado
                    </span>
                  )}
                </div>
                {error && (
                  <p role="alert" className="mt-1 font-label-sm text-label-sm text-error">
                    {error}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
