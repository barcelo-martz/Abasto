import { RUTAS } from "@/config/routes";
import type { DashboardAdmin } from "@abasto/contracts";
import { cn, Icon } from "@abasto/ui";
import Link from "next/link";

/** Reparto de las cuentas del panel según su estado. */
export function AccountStatusBar({ dashboard }: { dashboard: DashboardAdmin }) {
  const { usuariosPanel, usuariosActivos, usuariosPendientes, usuariosBloqueados } = dashboard;
  const estados = [
    { nombre: "Activas", cantidad: usuariosActivos, color: "bg-avail-dot", icono: "check_circle" },
    { nombre: "Pendientes", cantidad: usuariosPendientes, color: "bg-low-dot", icono: "schedule" },
    { nombre: "Bloqueadas", cantidad: usuariosBloqueados, color: "bg-out-dot", icono: "lock" },
    {
      nombre: "Inactivas",
      cantidad: Math.max(
        0,
        usuariosPanel - usuariosActivos - usuariosPendientes - usuariosBloqueados,
      ),
      color: "bg-outline",
      icono: "person_off",
    },
  ];

  return (
    <section
      aria-labelledby="estado-cuentas"
      className="rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
    >
      <h2 id="estado-cuentas" className="font-headline-md text-headline-md text-primary">
        Estado de las cuentas
      </h2>
      <div aria-hidden="true" className="mt-space-lg flex h-3 gap-0.5">
        {estados
          .filter((estado) => estado.cantidad > 0)
          .map((estado) => (
            <span
              key={estado.nombre}
              title={`${estado.nombre}: ${estado.cantidad}`}
              className={cn("rounded-sm first:rounded-l-full last:rounded-r-full", estado.color)}
              style={{ flexGrow: estado.cantidad }}
            />
          ))}
      </div>
      <ul className="mt-space-md divide-y divide-outline-variant/40">
        {estados.map((estado) => (
          <li
            key={estado.nombre}
            className="flex items-center gap-space-sm py-space-sm font-body-md text-body-md text-on-surface"
          >
            <span aria-hidden="true" className={cn("h-2.5 w-2.5 rounded-full", estado.color)} />
            <Icon name={estado.icono} size={20} className="text-on-surface-variant" />
            {estado.nombre}
            <span className="tabular ml-auto font-semibold">
              {estado.cantidad.toLocaleString("es-CU")}
            </span>
          </li>
        ))}
      </ul>
      <Link
        href={RUTAS.usuarios}
        className="group mt-space-sm inline-flex min-h-11 items-center gap-1 font-label-md text-label-md text-secondary"
      >
        Gestionar usuarios
        <Icon
          name="arrow_forward"
          size={18}
          className="transition-transform duration-200 group-hover:translate-x-1"
        />
      </Link>
    </section>
  );
}
