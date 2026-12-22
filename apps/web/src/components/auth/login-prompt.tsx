"use client";

import { RUTAS } from "@/config/routes";
import {
  Button,
  Icon,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "@abasto/ui";
import Link from "next/link";

/** Para volver a la página actual después de iniciar sesión. */
export const iniciarSesionYVolver = () =>
  `${RUTAS.login}?volver=${encodeURIComponent(window.location.pathname + window.location.search)}`;

/**
 * Aviso de que una acción necesita cuenta. Explica para qué sirve y deja elegir: entrar, crear la cuenta o seguir
 * sin ella. Nunca manda al inicio de sesión sin preguntar.
 */
export function LoginPrompt({
  open,
  onOpenChange,
  icono,
  titulo,
  descripcion,
  ventajas,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  icono: string;
  titulo: string;
  descripcion: string;
  ventajas: string[];
}) {
  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent>
        <ModalHeader icon={icono}>
          <ModalTitle>{titulo}</ModalTitle>
          <ModalDescription>{descripcion}</ModalDescription>
        </ModalHeader>
        <ModalBody>
          <ul className="flex flex-col gap-space-xs font-body-md text-body-md text-on-surface">
            {ventajas.map((ventaja) => (
              <li key={ventaja} className="flex items-start gap-space-xs">
                <Icon name="check_circle" size={20} className="mt-0.5 shrink-0 text-secondary" />
                {ventaja}
              </li>
            ))}
          </ul>
          <p className="mt-space-sm font-body-sm text-body-sm text-on-surface-variant">
            Crear una cuenta es gratis. Puedes seguir usando Abasto sin ella.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Ahora no
          </Button>
          <Button asChild variant="tonal">
            <Link href={RUTAS.registro}>Crear cuenta</Link>
          </Button>
          {open && (
            <Button asChild leadingIcon="login">
              <Link href={iniciarSesionYVolver()}>Iniciar sesión</Link>
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
