"use client";

import { AuthShell } from "@/features/auth";
import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { esApiError, restablecerContrasenaSchema } from "@abasto/contracts";
import { Alert, Button, Field, PasswordInput } from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";

export default function RestablecerContrasenaPage() {
  return (
    <Suspense fallback={null}>
      <RestablecerContrasenaPageContent />
    </Suspense>
  );
}

function RestablecerContrasenaPageContent() {
  const token = useSearchParams().get("token") ?? "";
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(restablecerContrasenaSchema),
    defaultValues: { token, contrasena: "", confirmarContrasena: "" },
  });

  useEffect(() => {
    setValue("token", token);
  }, [setValue, token]);

  const restablecer = useMutation({
    mutationFn: (nuevaContrasena: string) =>
      api.auth.restablecerContrasena({ token, contrasena: nuevaContrasena }),
    onError: (error) => {
      if (esApiError(error)) {
        setErrorGeneral(error.message);
        return;
      }
      setErrorGeneral(
        "No pudimos cambiar la contraseña. Solicita un nuevo enlace e inténtalo otra vez.",
      );
    },
  });

  function enviar(datos: { token: string; contrasena: string; confirmarContrasena: string }) {
    setErrorGeneral(undefined);
    clearErrors();
    restablecer.mutate(datos.contrasena);
  }

  return (
    <AuthShell
      title="Restablecer contraseña"
      description="Elige una contraseña nueva. Debe tener al menos 8 caracteres, una letra y un número."
      pitch="Recupera el acceso y sigue donde lo dejaste"
      back={{ href: RUTAS.login, label: "Volver al inicio de sesión" }}
    >
      {errorGeneral && (
        <div className="mt-space-md space-y-3">
          <Alert
            tone="error"
            title="No se pudo restablecer la contraseña"
            description={errorGeneral}
          />
          <Button asChild variant="tonal" fullWidth leadingIcon="refresh">
            <Link href={RUTAS.recuperar}>Solicitar un enlace nuevo</Link>
          </Button>
        </div>
      )}

      {restablecer.isSuccess ? (
        <div className="mt-space-md space-y-4">
          <Alert
            tone="success"
            title="Contraseña actualizada"
            description="Ya puedes iniciar sesión con tu nueva contraseña."
          />
          <Button asChild size="lg" variant="primary" fullWidth leadingIcon="login">
            <Link href={RUTAS.login}>Ir al inicio de sesión</Link>
          </Button>
        </div>
      ) : !token ? (
        <div className="mt-space-md space-y-4">
          <Alert
            tone="error"
            title="Enlace incompleto"
            description="Este enlace no incluye un token de recuperación. Solicita uno nuevo para continuar."
          />
          <Button asChild variant="primary" fullWidth leadingIcon="refresh">
            <Link href={RUTAS.recuperar}>Solicitar otro enlace</Link>
          </Button>
        </div>
      ) : (
        <form className="mt-space-md space-y-4" onSubmit={handleSubmit(enviar)} noValidate>
          <Field label="Nueva contraseña" required error={errors.contrasena?.message}>
            <PasswordInput
              {...register("contrasena", {
                onChange: () => {
                  setErrorGeneral(undefined);
                  clearErrors("contrasena");
                },
              })}
              leadingIcon="lock"
              placeholder="Escribe una contraseña nueva"
              autoComplete="new-password"
              state={errors.contrasena ? "error" : "default"}
            />
          </Field>
          <Field
            label="Confirma la nueva contraseña"
            required
            error={errors.confirmarContrasena?.message}
          >
            <PasswordInput
              {...register("confirmarContrasena", {
                onChange: () => {
                  setErrorGeneral(undefined);
                  clearErrors("confirmarContrasena");
                },
              })}
              leadingIcon="password"
              placeholder="Repite la contraseña nueva"
              autoComplete="new-password"
              state={errors.confirmarContrasena ? "error" : "default"}
            />
          </Field>
          <Button
            type="submit"
            size="lg"
            variant="primary"
            fullWidth
            leadingIcon="key"
            loading={restablecer.isPending}
            loadingText="Actualizando contraseña…"
          >
            Guardar nueva contraseña
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
