"use client";

import { AuthShell } from "@/features/auth";
import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { emitirCambioSesion } from "@/lib/session";
import { esApiError, loginSchema, type LoginInput } from "@abasto/contracts";
import { Alert, Button, Checkbox, Field, Icon, Input, PasswordInput } from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const registroPendiente = searchParams.get("registro") === "pendiente";
  // Solo rutas del propio portal: un enlace externo aquí serviría para engañar a la persona
  const volver = searchParams.get("volver");
  const destino =
    volver && volver.startsWith("/") && !volver.startsWith("//") ? volver : RUTAS.inicio;
  const [errorGeneral, setErrorGeneral] = useState<string>();
  // Bloqueada o desactivada por el administrador: la persona necesita saber cómo pedir que la revisen
  const [cuentaInactiva, setCuentaInactiva] = useState(false);
  const [recordar, setRecordar] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { correo: "", contrasena: "" },
  });

  const login = useMutation({
    mutationFn: (datos: LoginInput) => api.auth.login(datos),
    onSuccess: (respuesta) => {
      const storage = recordar ? localStorage : sessionStorage;
      localStorage.removeItem("abasto.accessToken");
      localStorage.removeItem("abasto.refreshToken");
      localStorage.removeItem("abasto.usuario");
      sessionStorage.removeItem("abasto.accessToken");
      sessionStorage.removeItem("abasto.refreshToken");
      sessionStorage.removeItem("abasto.usuario");
      storage.setItem("abasto.accessToken", respuesta.accessToken);
      storage.setItem("abasto.refreshToken", respuesta.refreshToken);
      storage.setItem("abasto.usuario", JSON.stringify(respuesta.usuario));
      emitirCambioSesion();
      router.push(destino);
      router.refresh();
    },
    onError: (error) => {
      if (esApiError(error)) {
        if (error.status === 403 && !/verific/i.test(error.message)) {
          setCuentaInactiva(true);
          return;
        }
        for (const campo of ["correo", "contrasena"] as (keyof LoginInput)[]) {
          const mensaje = error.erroresPorCampo[campo]?.[0];
          if (mensaje) setError(campo, { type: "server", message: mensaje });
        }
        setErrorGeneral(error.message);
        return;
      }
      setErrorGeneral("No pudimos iniciar sesión. Inténtalo nuevamente.");
    },
  });

  function enviar(datos: LoginInput) {
    setErrorGeneral(undefined);
    setCuentaInactiva(false);
    clearErrors();
    login.mutate(datos);
  }

  return (
    <AuthShell
      title="Bienvenido de nuevo"
      description="Accede para consultar medicamentos y gestionar tus recetas."
      pitch="Consulta disponibilidad, sigue tratamientos y organiza tus recetas desde una sola cuenta"
    >
      {cuentaInactiva && (
        <Alert
          tone="error"
          title="Tu cuenta no está activa"
          description="Puede que esté bloqueada o desactivada. Escríbele al administrador para saber por qué y pedir que la revise."
          actions={
            <Button asChild variant="tonal" size="sm" leadingIcon="mail">
              <Link href={RUTAS.contacto}>Escribir al administrador</Link>
            </Button>
          }
          className="mb-space-sm"
        />
      )}
      {errorGeneral && (
        <Alert
          tone="error"
          title="No se pudo iniciar sesión"
          description={errorGeneral}
          className="mb-space-sm"
        />
      )}
      {registroPendiente && !errorGeneral && !cuentaInactiva && (
        <Alert
          tone="info"
          title="Verifica tu correo"
          description="La cuenta se creó correctamente. En desarrollo, busca el enlace de verificación en los logs de la API."
          className="mb-space-sm"
        />
      )}

      <form className="space-y-space-md" onSubmit={handleSubmit(enviar)} noValidate>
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
            placeholder="usuario@infomed.cu"
            autoComplete="email"
            state={errors.correo ? "error" : "default"}
          />
        </Field>

        <Field
          label="Contraseña"
          required
          error={errors.contrasena?.message}
          labelAside={
            <Link
              href={RUTAS.recuperar}
              className="font-semibold text-secondary hover:text-primary"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          }
        >
          <PasswordInput
            {...register("contrasena", {
              onChange: () => {
                setErrorGeneral(undefined);
                clearErrors("contrasena");
              },
            })}
            leadingIcon="lock"
            placeholder="Ingresa tu contraseña"
            autoComplete="current-password"
            state={errors.contrasena ? "error" : "default"}
          />
        </Field>

        <div className="flex items-center justify-between">
          <Checkbox
            checked={recordar}
            onCheckedChange={(checked) => setRecordar(checked === true)}
            label="Recordar sesión"
          />
        </div>

        <Button
          type="submit"
          size="lg"
          variant="primary"
          fullWidth
          leadingIcon="login"
          loading={login.isPending}
          loadingText="Iniciando sesión…"
        >
          Iniciar sesión
        </Button>
      </form>

      <div className="relative my-space-md flex items-center">
        <div className="h-px w-full bg-outline-variant/60" />
        <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap bg-surface-container-lowest px-3 font-body-sm text-body-sm text-on-surface-variant">
          o continúa sin cuenta
        </span>
      </div>

      <Button asChild variant="tonal" size="lg" fullWidth>
        <Link href={RUTAS.buscar}>
          <Icon name="search" size={20} className="text-secondary" />
          Consultar como invitado
        </Link>
      </Button>

      <p className="mt-space-md text-center font-body-sm text-body-sm text-on-surface-variant">
        ¿Aún no tienes cuenta?{" "}
        <Link href={RUTAS.registro} className="font-semibold text-primary hover:text-secondary">
          Crear cuenta ciudadana
        </Link>
      </p>
    </AuthShell>
  );
}
