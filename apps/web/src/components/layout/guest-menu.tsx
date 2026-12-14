"use client";
import { RUTAS } from "@/config/routes";
import { cn, Icon, Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@abasto/ui";
import Link from "next/link";

const OPCIONES = [
  {
    href: RUTAS.login,
    icono: "login",
    titulo: "Iniciar sesión",
    texto: "Ya tengo una cuenta",
  },
  {
    href: RUTAS.registro,
    icono: "person_add",
    titulo: "Crear cuenta",
    texto: "Es gratis y recibes avisos",
  },
];

/** Menú del icono de usuario en móvil, cuando no hay sesión. */
export function GuestMenu({ tone }: { tone: "light" | "dark" }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label="Acceder a tu cuenta"
        className={cn(
          "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors md:hidden",
          tone === "dark"
            ? "text-white hover:bg-white/10 data-[state=open]:bg-white/15"
            : "text-primary hover:bg-surface-container data-[state=open]:bg-surface-container",
        )}
      >
        <Icon name="person" size={22} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 animate-modal-in p-space-xs md:hidden">
        <nav aria-label="Acceso">
          <ul>
            {OPCIONES.map((opcion) => (
              <li key={opcion.href}>
                <PopoverClose asChild>
                  <Link
                    href={opcion.href}
                    className="flex min-h-14 items-center gap-space-sm rounded-xl px-space-sm py-space-xs transition-colors hover:bg-surface-container-low"
                  >
                    <Icon name={opcion.icono} size={22} className="text-secondary" />
                    <span className="flex flex-col">
                      <span className="font-label-md text-label-md text-primary">
                        {opcion.titulo}
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant">
                        {opcion.texto}
                      </span>
                    </span>
                  </Link>
                </PopoverClose>
              </li>
            ))}
          </ul>
        </nav>
      </PopoverContent>
    </Popover>
  );
}
