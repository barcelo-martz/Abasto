"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { esApiError } from "@abasto/contracts";
import { Alert, Button, Icon } from "@abasto/ui";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";

export function AccountSecurityPanel({ email, role }: { email: string; role: string }) {
  const recovery = useMutation({
    mutationFn: () => api.auth.solicitarRecuperacion({ correo: email }),
  });

  return (
    <div className="grid items-start gap-space-lg lg:grid-cols-12">
      <section className="flex flex-col gap-space-lg rounded-2xl bg-surface-container-lowest p-space-lg shadow-card-sm lg:col-span-7 md:p-space-xl">
        <div className="flex items-center gap-space-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container-low text-primary">
            <Icon name="key" size={20} />
          </span>
          <div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface">
              Contraseña y acceso
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Restablece tu contraseña mediante el flujo seguro por correo.
            </p>
          </div>
        </div>

        {recovery.isSuccess && (
          <Alert
            tone="success"
            title="Solicitud enviada"
            description="Si hay una cuenta asociada a este correo, recibirás instrucciones para restablecer la contraseña."
          />
        )}
        {recovery.isError && (
          <Alert
            tone="error"
            title="No se pudo enviar la solicitud"
            description={
              esApiError(recovery.error)
                ? recovery.error.message
                : "Comprueba tu conexión e inténtalo nuevamente."
            }
          />
        )}

        <div className="flex flex-col gap-space-sm rounded-xl bg-surface-container-low p-space-md">
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            Correo de recuperación
          </span>
          <span className="break-all font-body-md text-body-md font-semibold text-on-surface">
            {email}
          </span>
          <Button
            variant="primary"
            leadingIcon="mail"
            loading={recovery.isPending}
            loadingText="Enviando solicitud…"
            onClick={() => recovery.mutate()}
          >
            Enviar enlace de recuperación
          </Button>
          <Link
            href={RUTAS.recuperar}
            className="inline-flex items-center gap-1 self-start font-label-sm text-label-sm font-semibold text-primary hover:text-secondary"
          >
            Usar otro correo
            <Icon name="arrow_forward" size={16} />
          </Link>
        </div>

        <p className="font-body-sm text-body-sm text-on-surface-variant">
          El servicio no admite cambiar la contraseña introduciendo la actual; utiliza el enlace de
          un solo uso enviado por correo.
        </p>
      </section>

      <section className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card-sm lg:col-span-5 md:p-space-xl">
        <div className="flex items-center gap-space-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary-container/40 text-secondary">
            <Icon name="devices" size={20} />
          </span>
          <div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface">Sesión actual</h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Acceso autenticado en este navegador
            </p>
          </div>
        </div>
        <div className="flex items-start gap-space-sm rounded-xl bg-surface-container-low p-space-md">
          <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-secondary" />
          <div>
            <p className="font-label-md text-label-md font-semibold text-on-surface">
              Sesión activa
            </p>
            <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
              Rol de acceso: {role}
            </p>
          </div>
        </div>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          La API no expone un listado de otros dispositivos ni configuración de doble factor.
        </p>
      </section>
    </div>
  );
}
