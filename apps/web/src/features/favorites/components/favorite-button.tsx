"use client";

import { LoginPrompt } from "@/components/auth/login-prompt";
import { Icon } from "@abasto/ui";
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
  const { haySesion, esCiudadano, esFavorito, alternar } = useFavoritos();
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
      <LoginPrompt
        open={avisar}
        onOpenChange={setAvisar}
        icono="favorite"
        titulo="Inicia sesión para guardar favoritos"
        descripcion="Los favoritos se guardan en tu cuenta para que los encuentres desde cualquier dispositivo."
        ventajas={[
          "Ves al momento en cuántas farmacias hay lo que guardaste.",
          "Tienes a mano tus farmacias de siempre, con su teléfono y cómo llegar.",
        ]}
      />
    </>
  );
}
