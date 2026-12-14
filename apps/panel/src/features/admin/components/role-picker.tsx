"use client";
import { ETIQUETA_ROL, ICONO_ROL } from "@/config/navigation";
import type { RolUsuario } from "@abasto/contracts";
import { Icon } from "@abasto/ui";
import type { UseFormRegisterReturn } from "react-hook-form";

const ROLES: { rol: RolUsuario; descripcion: string }[] = [
  {
    rol: "PERSONAL_FARMACIA",
    descripcion: "Gestiona el inventario y las alertas de su farmacia.",
  },
  {
    rol: "PERSONAL_ALMACEN",
    descripcion: "Gestiona las entradas y los despachos de su almacén.",
  },
  {
    rol: "SUPERVISOR_MUNICIPAL",
    descripcion: "Supervisa las farmacias de su municipio y sus traslados.",
  },
  {
    rol: "ADMINISTRADOR",
    descripcion: "Gestiona las cuentas y la configuración de todo el sistema.",
  },
];

export function RolePicker({
  registro,
  error,
}: {
  registro: UseFormRegisterReturn<"rol">;
  error?: string;
}) {
  return (
    <fieldset aria-describedby={error ? "rol-error" : undefined}>
      <legend className="sr-only">Rol</legend>
      <div className="grid gap-space-sm sm:grid-cols-2">
        {ROLES.map(({ rol, descripcion }) => (
          <label
            key={rol}
            className="group flex cursor-pointer items-start gap-space-sm rounded-xl p-space-md shadow-[0_0_0_1px_var(--color-outline-variant)] transition-[box-shadow,background-color] duration-200 hover:bg-surface-container-low has-checked:bg-secondary-container/30 has-checked:shadow-[0_0_0_2px_var(--color-secondary)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-secondary"
          >
            <input type="radio" value={rol} className="peer sr-only" {...registro} />
            <Icon name={ICONO_ROL[rol]} size={24} className="text-secondary" />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="font-label-md text-label-md text-primary">{ETIQUETA_ROL[rol]}</span>
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                {descripcion}
              </span>
            </span>
            <Icon
              name="check_circle"
              size={22}
              filled
              className="scale-50 text-secondary opacity-0 transition duration-200 peer-checked:scale-100 peer-checked:opacity-100"
            />
          </label>
        ))}
      </div>
      {error && (
        <p
          id="rol-error"
          role="alert"
          className="mt-space-xs flex items-center gap-1 font-label-sm text-label-sm text-error"
        >
          <Icon name="error" size={14} filled />
          {error}
        </p>
      )}
    </fieldset>
  );
}
