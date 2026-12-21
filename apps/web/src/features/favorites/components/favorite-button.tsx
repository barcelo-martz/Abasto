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
import { useState } from "react";
import { useFavoritos, type TipoFavorito } from "../use-favoritos";

/**
 * Corazón para guardar un medicamento o una farmacia. Sin sesión explica por qué hace falta y deja elegir; al
 * personal del panel no se le muestra, porque los favoritos son de los ciudadanos.
 */
export function FavoriteButton({
  tipo,
  id,
  nombre,
  claro = false,
}: {
  tipo: TipoFavorito;
  id: string;
  nombre: string;
  /** Sobre fondo oscuro. */
  claro?: boolean;
}) {
  const { haySesion, esCiudadano, esFavorito, alternar, iniciarSesion } = useFavoritos();
  const [avisar, setAvisar] = useState(false);
  if (haySesion && !esCiudadano) return null;

  const guardado = esCiudadano && esFavorito(tipo, id);
  return (
    <>
      <button
        type="button"
        aria-pressed={guardado}
        aria-label={guardado ? `Quitar ${nombre} de favoritos` : `Guardar ${nombre} en favoritos`}
        onClick={() => (esCiudadano ? alternar(tipo, id) : setAvisar(true))}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-space-md font-label-md text-label-md transition-colors ${
          claro
            ? "bg-white/10 text-white hover:bg-white/20"
            : guardado
              ? "bg-error-container text-on-error-container"
              : "bg-surface-container text-on-surface hover:bg-surface-container-high"
        }`}
      >
        <Icon
          name="favorite"
          size={20}
          filled={guardado}
          className={guardado && !claro ? "text-error" : ""}
        />
        {guardado ? "Guardado" : "Guardar"}
      </button>

      <Modal open={avisar} onOpenChange={setAvisar}>
        <ModalContent>
          <ModalHeader icon="favorite">
            <ModalTitle>Inicia sesión para guardar favoritos</ModalTitle>
            <ModalDescription>
              Los favoritos se guardan en tu cuenta para que los encuentres desde cualquier
              dispositivo.
            </ModalDescription>
          </ModalHeader>
          <ModalBody>
            <ul className="flex flex-col gap-space-xs font-body-md text-body-md text-on-surface">
              <li className="flex items-start gap-space-xs">
                <Icon name="check_circle" size={20} className="mt-0.5 shrink-0 text-secondary" />
                Ves al momento en cuántas farmacias hay lo que guardaste.
              </li>
              <li className="flex items-start gap-space-xs">
                <Icon name="check_circle" size={20} className="mt-0.5 shrink-0 text-secondary" />
                Tienes a mano tus farmacias de siempre, con su teléfono y cómo llegar.
              </li>
            </ul>
            <p className="mt-space-sm font-body-sm text-body-sm text-on-surface-variant">
              Crear una cuenta es gratis. Puedes seguir buscando sin ella.
            </p>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" onClick={() => setAvisar(false)}>
              Ahora no
            </Button>
            <Button asChild variant="tonal">
              <Link href={RUTAS.registro}>Crear cuenta</Link>
            </Button>
            <Button asChild leadingIcon="login">
              <Link href={iniciarSesion()}>Iniciar sesión</Link>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
