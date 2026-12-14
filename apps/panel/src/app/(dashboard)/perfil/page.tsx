"use client";

import { ETIQUETA_ROL } from "@/config/navigation";
import { useSesion } from "@/features/auth/session";
import { PageHeader } from "@abasto/ui";

export default function PerfilPage() {
  const sesion = useSesion();
  if (!sesion) return null;

  const { usuario } = sesion;
  const nombre = `${usuario.nombres} ${usuario.apellidos}`.trim();
  const datos = [
    { etiqueta: "Nombre completo", valor: nombre },
    { etiqueta: "Correo institucional", valor: usuario.correo },
    { etiqueta: "Rol", valor: ETIQUETA_ROL[usuario.rol] },
    { etiqueta: "Identificador de usuario", valor: usuario.id },
  ];

  return (
    <div className="flex max-w-4xl flex-col gap-space-xl">
      <PageHeader
        title="Mi perfil"
        description="Estos datos los gestiona un administrador. Si algo no es correcto, pídele que lo actualice."
      />
      <section className="rounded-2xl bg-surface-container-lowest p-space-lg shadow-card md:p-space-xl">
        <dl className="divide-y divide-outline-variant/40">
          {datos.map((dato) => (
            <div
              key={dato.etiqueta}
              className="flex flex-col gap-1 py-space-md first:pt-0 last:pb-0 sm:flex-row sm:gap-space-lg"
            >
              <dt className="w-56 shrink-0 font-body-md text-body-md text-on-surface-variant">
                {dato.etiqueta}
              </dt>
              <dd className="break-words font-body-md text-body-md font-semibold text-on-surface">
                {dato.valor}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
