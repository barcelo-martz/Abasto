"use client";

import { AREA_POR_ROL } from "@/config/navigation";
import { guardarSesion, obtenerSesion } from "@/features/auth/session";
import { WaitingNotice } from "@/features/sync";
import { api } from "@/lib/api";
import { esApiError, loginSchema, RolUsuario, type LoginInput } from "@abasto/contracts";
import {
  Alert,
  AuthLayout,
  Button,
  Checkbox,
  Field,
  Icon,
  Input,
  MapPin,
  PasswordInput,
  type GridPoint,
} from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useEffect, useState } from "react";

/** Marcadores decorativos: no representan farmacias reales. */
const UNIDADES: { at: GridPoint; status: "available" | "low" | "stale" }[] = [
  { at: [-1, 0], status: "available" },
  { at: [2, 0], status: "available" },
  { at: [4, -1], status: "low" },
  { at: [-4, 0], status: "available" },
  { at: [0, -2], status: "stale" },
  { at: [1, 2], status: "available" },
  { at: [-3, 2], status: "available" },
];

export default function LoginPage() {
  const router = useRouter();
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const [recordar, setRecordar] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { correo: "", contrasena: "" },
  });

  // La aplicación instalada abre aquí: con la sesión recordada se pasa directamente al área
  useEffect(() => {
    const rol = obtenerSesion()?.usuario.rol;
    const area = rol && AREA_POR_ROL[rol];
    if (area) router.replace(area);
  }, [router]);

  async function enviar(datos: LoginInput) {
    setErrorGeneral(undefined);
    clearErrors();
    try {
      const respuesta = await api.auth.login(datos);

      if (respuesta.usuario.rol === RolUsuario.CIUDADANO) {
        setErrorGeneral("Esta cuenta pertenece al portal ciudadano y no puede acceder al panel.");
        return;
      }

      const area = AREA_POR_ROL[respuesta.usuario.rol];
      if (!area) {
        setErrorGeneral("Tu rol no tiene un área de gestión asignada.");
        return;
      }

      guardarSesion(
        {
          accessToken: respuesta.accessToken,
          refreshToken: respuesta.refreshToken,
          usuario: respuesta.usuario,
        },
        recordar,
      );
      router.push(area);
      router.refresh();
    } catch (error) {
      if (esApiError(error)) {
        for (const campo of ["correo", "contrasena"] as (keyof LoginInput)[]) {
          const mensaje = error.erroresPorCampo[campo]?.[0];
          if (mensaje) setError(campo, { type: "server", message: mensaje });
        }
        setErrorGeneral(error.message);
      } else {
        setErrorGeneral("No pudimos conectar con la API. Inténtalo nuevamente.");
      }
    }
  }

  return (
    <AuthLayout
      title="Panel de gestión"
      description="Inicia sesión con tu cuenta institucional."
      pitch="Todas las farmacias de la red, en un solo panel"
      mapSide="left"
      markers={UNIDADES.map((unidad, i) => (
        <MapPin
          key={unidad.at.join()}
          at={unidad.at}
          status={unidad.status}
          radar={unidad.status === "low"}
          delay={300 + i * 130}
          scale={1.1}
        />
      ))}
    >
      <WaitingNotice />
      {errorGeneral && (
        <Alert
          tone="error"
          title="No se pudo ingresar"
          description={errorGeneral}
          className="mb-space-md"
        />
      )}

      <form className="space-y-space-md" onSubmit={handleSubmit(enviar)} noValidate>
        <Field label="Correo institucional" required error={errors.correo?.message}>
          <Input
            {...register("correo", {
              onChange: () => {
                setErrorGeneral(undefined);
                clearErrors("correo");
              },
            })}
            type="email"
            leadingIcon="alternate_email"
            placeholder="usuario@minsap.cu"
            autoComplete="username"
            state={errors.correo ? "error" : "default"}
          />
        </Field>

        <Field label="Contraseña" required error={errors.contrasena?.message}>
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

        <div className="-mt-2 flex justify-end">
          <Link
            href={new URL(
              "/recuperar",
              process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3000",
            ).toString()}
            className="font-label-sm text-label-sm font-semibold text-secondary hover:text-primary"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        <Checkbox
          checked={recordar}
          onCheckedChange={(checked) => setRecordar(checked === true)}
          label="Recordar sesión en este equipo"
        />

        <Button
          type="submit"
          size="lg"
          fullWidth
          leadingIcon="login"
          loading={isSubmitting}
          loadingText="Validando acceso…"
        >
          Ingresar al sistema
        </Button>
      </form>

      <Link
        href={process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3000"}
        className="group mx-auto mt-space-lg flex w-fit min-h-11 items-center gap-1.5 font-label-md text-label-md text-secondary"
      >
        Ir al portal ciudadano
        <Icon
          name="arrow_forward"
          size={18}
          className="transition-transform duration-200 group-hover:translate-x-1"
        />
      </Link>
    </AuthLayout>
  );
}
