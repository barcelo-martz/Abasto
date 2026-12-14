"use client";
import { Button, Field, PasswordInput } from "@abasto/ui";
import { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

function generarContrasena() {
  const caracteres = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*";
  const aleatorios = new Uint32Array(16);
  crypto.getRandomValues(aleatorios);
  return Array.from(aleatorios, (numero) => caracteres[numero % caracteres.length]).join("");
}

export function TemporaryPasswordField({
  registro,
  valor,
  error,
  opcional,
  onGenerar,
}: {
  registro: UseFormRegisterReturn<"contrasenaTemporal">;
  valor: string;
  error?: string;
  /** Al editar, vacío conserva la contraseña actual. */
  opcional: boolean;
  onGenerar: (contrasena: string) => void;
}) {
  const [aviso, setAviso] = useState<string | null>(null);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor);
      setAviso("Contraseña copiada.");
    } catch {
      setAviso("No se pudo copiar. Muéstrala y cópiala a mano.");
    }
  }

  return (
    <div className="flex flex-col gap-space-sm">
      <Field
        label={opcional ? "Nueva contraseña temporal" : "Contraseña temporal"}
        required={!opcional}
        error={error}
        hint={
          aviso ??
          (opcional
            ? "Déjala vacía para conservar la actual."
            : "Mínimo 8 caracteres, con al menos una letra y un número.")
        }
      >
        <PasswordInput
          {...registro}
          autoComplete="new-password"
          leadingIcon="key"
          className="font-numeric-data tracking-wide"
        />
      </Field>
      <div className="flex flex-wrap gap-space-xs">
        <Button
          variant="tonal"
          leadingIcon="autorenew"
          onClick={() => {
            onGenerar(generarContrasena());
            setAviso(null);
          }}
        >
          Generar contraseña
        </Button>
        <Button
          variant="tonal"
          leadingIcon="content_copy"
          disabled={!valor}
          onClick={() => void copiar()}
        >
          Copiar
        </Button>
      </div>
    </div>
  );
}
