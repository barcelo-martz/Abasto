import type { DashboardAdmin } from "@abasto/contracts";
import { Icon, TableEmpty } from "@abasto/ui";

/** Acciones que registra la API en la bitácora. */
const ACCIONES: Record<string, { texto: string; icono: string }> = {
  USUARIO_CREADO_POR_ADMIN: { texto: "Creó una cuenta", icono: "person_add" },
  USUARIO_ACTUALIZADO_POR_ADMIN: { texto: "Actualizó una cuenta", icono: "edit" },
  USUARIO_ELIMINADO_POR_ADMIN: { texto: "Desactivó una cuenta", icono: "person_remove" },
  USUARIO_REGISTRADO: { texto: "Se registró en el portal", icono: "how_to_reg" },
  CUENTA_BLOQUEADA: { texto: "Cuenta bloqueada por intentos fallidos", icono: "lock" },
  CONTRASENA_RESTABLECIDA: { texto: "Restableció su contraseña", icono: "lock_reset" },
  INVENTARIO_AJUSTE: { texto: "Ajustó una existencia", icono: "sync_alt" },
  INVENTARIO_BAJA: { texto: "Dio de baja existencias", icono: "delete" },
  INVENTARIO_CONTEO: { texto: "Confirmó un conteo físico", icono: "fact_check" },
  DISTRIBUCION_REGISTRADA: { texto: "Registró una distribución", icono: "local_shipping" },
  DISTRIBUCION_CONFIRMADA: { texto: "Confirmó una recepción", icono: "inventory" },
  DISTRIBUCION_CANCELADA: { texto: "Canceló una distribución", icono: "cancel" },
  FARMACIA_CREADA: { texto: "Registró una farmacia", icono: "storefront" },
  FARMACIA_ACTUALIZADA: { texto: "Actualizó una farmacia", icono: "edit" },
  ALMACEN_CREADO: { texto: "Registró un almacén", icono: "warehouse" },
  ALMACEN_ACTUALIZADO: { texto: "Actualizó un almacén", icono: "edit" },
  PRODUCTO_CREADO: { texto: "Añadió un producto al catálogo", icono: "medication" },
  PRODUCTO_ACTUALIZADO: { texto: "Actualizó un producto del catálogo", icono: "edit" },
  PRODUCTO_DESACTIVADO: { texto: "Desactivó un producto del catálogo", icono: "visibility_off" },
  PRODUCTO_ACTIVADO: { texto: "Reactivó un producto del catálogo", icono: "visibility" },
  CORREO_VERIFICADO: { texto: "Verificó su correo", icono: "mark_email_read" },
};

const fecha = new Intl.DateTimeFormat("es-CU", { dateStyle: "medium", timeStyle: "short" });

/** Las acciones nuevas que aún no tienen texto propio se muestran legibles. */
const legible = (accion: string) => {
  const texto = accion.replaceAll("_", " ").toLocaleLowerCase("es");
  return texto.charAt(0).toLocaleUpperCase("es") + texto.slice(1);
};

export function RecentActivity({ eventos }: { eventos: DashboardAdmin["auditoriaReciente"] }) {
  return (
    <section
      aria-labelledby="actividad"
      className="rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
    >
      <h2 id="actividad" className="font-headline-md text-headline-md text-primary">
        Actividad reciente
      </h2>
      {eventos.length === 0 ? (
        <TableEmpty
          title="Sin actividad todavía"
          description="Aquí aparecerán los cambios en las cuentas."
        />
      ) : (
        <ol className="mt-space-sm divide-y divide-outline-variant/40">
          {eventos.map((evento) => {
            const accion = ACCIONES[evento.accion];
            return (
              <li key={evento.id} className="flex items-center gap-space-md py-space-md">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container text-primary">
                  <Icon name={accion?.icono ?? "history"} size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-label-md text-label-md text-on-surface">
                    {accion?.texto ?? legible(evento.accion)}
                  </p>
                  <p className="truncate font-body-sm text-body-sm text-on-surface-variant">
                    {evento.usuarioNombre ?? "Sistema"}
                  </p>
                </div>
                <time
                  dateTime={evento.creadoEn}
                  className="tabular shrink-0 text-right font-body-sm text-body-sm text-on-surface-variant"
                >
                  {fecha.format(new Date(evento.creadoEn))}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
