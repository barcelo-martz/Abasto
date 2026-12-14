"use client";

import { AuthShell } from "@/features/auth";
import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { esApiError, solicitarRecuperacionSchema } from "@abasto/contracts";
import { Alert, Button, Field, Input } from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useState } from "react";

export default function RecuperarContrasenaPage() {
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(solicitarRecuperacionSchema),
    defaultValues: { correo: "" },
  });

  const recuperar = useMutation({
    mutationFn: (email: string) => api.auth.solicitarRecuperacion({ correo: email }),
    onError: (error) => {
      if (esApiError(error)) {
        const correoError = error.erroresPorCampo.correo?.[0];
        if (correoError) setError("correo", { type: "server", message: correoError });
        setErrorGeneral(correoError ? undefined : error.message);
        return;
      }
      setErrorGeneral("No pudimos procesar la solicitud. Inténtalo nuevamente.");
    },
  });

  function enviar(datos: { correo: string }) {
    setErrorGeneral(undefined);
    clearErrors();
    recuperar.mutate(datos.correo.trim());
  }

  return (
    <AuthShell
      title="¿Olvidaste tu contraseña?"
      description="Escribe el correo asociado a tu cuenta. Te enviaremos un enlace de un solo uso, válido durante 15 minutos."
      pitch="Recupera el acceso y sigue donde lo dejaste"
      back={{ href: RUTAS.login, label: "Volver al inicio de sesión" }}
    >
      {errorGeneral && (
        <Alert
          tone="error"
          title="No se pudo enviar la solicitud"
          description={errorGeneral}
          className="mt-space-md"
        />
      )}

      {recuperar.isSuccess ? (
        <div className="mt-space-md space-y-4">
          <Alert
            tone="success"
            title="Revisa tu correo"
            description="Si existe una cuenta asociada a esa dirección, recibirás instrucciones para restablecer la contraseña."
          />
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            En desarrollo, el enlace aparece en los logs de la API. Si no recibes el mensaje, revisa
            también la carpeta de correo no deseado.
          </p>
          <Button variant="tonal" fullWidth onClick={() => recuperar.reset()}>
            Usar otro correo
          </Button>
        </div>
      ) : (
        <form className="mt-space-md space-y-4" onSubmit={handleSubmit(enviar)} noValidate>
          <Field label="Correo electrónico" required error={errors.correo?.message}>
            <Input
              {...register("correo", {
                onChange: () => {
                  setErrorGeneral(undefined);
                  clearErrors("correo");
                },
              })}
              type="email"
              leadingIcon="alternate_email"
              placeholder="usuario@correo.com"
              autoComplete="email"
              state={errors.correo ? "error" : "default"}
            />
          </Field>
          <Button
            type="submit"
            size="lg"
            variant="primary"
            fullWidth
            leadingIcon="mail"
            loading={recuperar.isPending}
            loadingText="Enviando solicitud…"
          >
            Enviar enlace de recuperación
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
