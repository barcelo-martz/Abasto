"use client";

import { AuthShell } from "@/features/auth";
import { RUTAS } from "@/config/routes";
import { obtenerMunicipios, PROVINCIAS } from "@/config/territory";
import { api } from "@/lib/api";
import {
  aRegistroRequest,
  esApiError,
  registroSchema,
  type RegistroInput,
} from "@abasto/contracts";
import { Alert, Button, Checkbox, Field, Icon, Input, PasswordInput, Select } from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

const BENEFICIOS = [
  { icon: "notifications_active", text: "Avisos cuando llegue tu medicamento" },
  { icon: "medication", text: "Seguimiento de tus tratamientos continuos" },
  { icon: "map", text: "El recorrido más directo a farmacias con existencia" },
  { icon: "verified_user", text: "Datos protegidos según la Ley No. 149" },
] as const;

export default function RegistroPage() {
  const router = useRouter();
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [errorTerminos, setErrorTerminos] = useState<string>();
  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    setValue,
    formState: { errors },
  } = useForm<RegistroInput>({
    resolver: zodResolver(registroSchema),
    defaultValues: {
      nombres: "",
      apellidos: "",
      correo: "",
      contrasena: "",
      confirmarContrasena: "",
      provinciaId: "",
      municipioId: "",
    },
  });
  const provinciaId = useWatch({ control, name: "provinciaId" });
  const contrasena = useWatch({ control, name: "contrasena" });
  const confirmarContrasena = useWatch({ control, name: "confirmarContrasena" });
  const municipios = obtenerMunicipios(provinciaId);

  const registro = useMutation({
    mutationFn: (datos: RegistroInput) => api.auth.registro(aRegistroRequest(datos)),
    onSuccess: () => router.push(`${RUTAS.login}?registro=pendiente`),
    onError: (error) => {
      if (esApiError(error)) {
        for (const campo of [
          "nombres",
          "apellidos",
          "correo",
          "contrasena",
          "provinciaId",
          "municipioId",
        ] as (keyof RegistroInput)[]) {
          const mensaje = error.erroresPorCampo[campo]?.[0];
          if (mensaje) setError(campo, { type: "server", message: mensaje });
        }
        setErrorGeneral(error.message);
        return;
      }
      setErrorGeneral("No pudimos completar el registro. Inténtalo nuevamente.");
    },
  });

  function enviar(datos: RegistroInput) {
    setErrorGeneral(undefined);
    setErrorTerminos(undefined);

    if (!aceptaTerminos) {
      setErrorTerminos("Debes aceptar los términos y la política de protección de datos.");
      return;
    }

    clearErrors();
    registro.mutate(datos);
  }

  const tieneLongitud = contrasena.length >= 8;
  const tieneNumero = /[0-9]/.test(contrasena);
  const tieneMayuscula = /[A-Z]/.test(contrasena);
  const coincide = confirmarContrasena.length > 0 && contrasena === confirmarContrasena;

  return (
    <AuthShell
      title="Crear cuenta ciudadana"
      description="Accede a la red nacional de disponibilidad y seguimiento de medicamentos."
      pitch="Tu acceso seguro al cuadro básico nacional"
      points={BENEFICIOS}
    >
      <form className="space-y-space-md" onSubmit={handleSubmit(enviar)} noValidate>
        {errorGeneral && (
          <Alert tone="error" title="No se pudo crear la cuenta" description={errorGeneral} />
        )}

        <div className="grid grid-cols-1 gap-space-md sm:grid-cols-2">
          <Field label="Nombres" required error={errors.nombres?.message}>
            <Input
              {...register("nombres", {
                onChange: () => {
                  setErrorGeneral(undefined);
                  clearErrors("nombres");
                },
              })}
              leadingIcon="person"
              placeholder="Ej. Claudia"
              autoComplete="given-name"
              state={errors.nombres ? "error" : "default"}
            />
          </Field>
          <Field label="Apellidos" required error={errors.apellidos?.message}>
            <Input
              {...register("apellidos", {
                onChange: () => {
                  setErrorGeneral(undefined);
                  clearErrors("apellidos");
                },
              })}
              leadingIcon="badge"
              placeholder="Ej. Pérez Mesa"
              autoComplete="family-name"
              state={errors.apellidos ? "error" : "default"}
            />
          </Field>
        </div>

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

        <div className="grid grid-cols-1 gap-space-md sm:grid-cols-2">
          <Field label="Provincia" required error={errors.provinciaId?.message}>
            <Controller
              control={control}
              name="provinciaId"
              render={({ field }) => (
                <Select
                  value={field.value || undefined}
                  onValueChange={(value) => {
                    field.onChange(value);
                    clearErrors("provinciaId");
                    setValue("municipioId", "", { shouldDirty: true });
                    clearErrors("municipioId");
                  }}
                  onBlur={field.onBlur}
                  placeholder="Selecciona una provincia"
                  state={errors.provinciaId ? "error" : "default"}
                  options={PROVINCIAS.map((provincia) => ({
                    value: provincia.id,
                    label: provincia.nombre,
                    icon: "location_city",
                  }))}
                />
              )}
            />
          </Field>
          <Field label="Municipio" required error={errors.municipioId?.message}>
            <Controller
              control={control}
              name="municipioId"
              render={({ field }) => (
                <Select
                  value={field.value || undefined}
                  onValueChange={(value) => {
                    field.onChange(value);
                    clearErrors("municipioId");
                  }}
                  onBlur={field.onBlur}
                  placeholder={
                    !provinciaId ? "Primero selecciona provincia" : "Selecciona un municipio"
                  }
                  disabled={!provinciaId}
                  state={errors.municipioId ? "error" : "default"}
                  options={municipios.map((municipio) => ({
                    value: municipio.id,
                    label: municipio.nombre,
                    icon: "pin_drop",
                  }))}
                />
              )}
            />
          </Field>
        </div>

        <Field label="Contraseña" required error={errors.contrasena?.message}>
          <PasswordInput
            {...register("contrasena", {
              onChange: () => {
                setErrorGeneral(undefined);
                clearErrors("contrasena");
              },
            })}
            leadingIcon="lock"
            placeholder="Mínimo 8 caracteres"
            autoComplete="new-password"
            state={errors.contrasena ? "error" : "default"}
          />
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {[tieneLongitud, tieneNumero, tieneMayuscula].map((activo, index) => (
              <span
                key={index}
                className={`h-1.5 rounded-full transition-colors duration-300 ${activo ? "bg-secondary" : "bg-surface-container-high"}`}
              />
            ))}
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1 font-label-sm text-label-sm text-on-surface-variant sm:grid-cols-3">
            <span className={tieneLongitud ? "text-secondary" : undefined}>
              <Icon
                name={tieneLongitud ? "check_circle" : "radio_button_unchecked"}
                size={14}
                className="mr-1 inline"
              />
              8 caracteres
            </span>
            <span className={tieneNumero ? "text-secondary" : undefined}>
              <Icon
                name={tieneNumero ? "check_circle" : "radio_button_unchecked"}
                size={14}
                className="mr-1 inline"
              />
              Número
            </span>
            <span className={tieneMayuscula ? "text-secondary" : undefined}>
              <Icon
                name={tieneMayuscula ? "check_circle" : "radio_button_unchecked"}
                size={14}
                className="mr-1 inline"
              />
              Mayúscula
            </span>
          </div>
        </Field>

        <Field label="Confirmar contraseña" required error={errors.confirmarContrasena?.message}>
          <PasswordInput
            {...register("confirmarContrasena", {
              onChange: () => {
                setErrorGeneral(undefined);
                clearErrors("confirmarContrasena");
              },
            })}
            leadingIcon="lock_reset"
            placeholder="Repite tu contraseña"
            autoComplete="new-password"
            state={errors.confirmarContrasena ? "error" : coincide ? "success" : "default"}
          />
        </Field>

        <Checkbox
          checked={aceptaTerminos}
          onCheckedChange={(checked) => {
            const aceptado = checked === true;
            setAceptaTerminos(aceptado);
            if (aceptado) setErrorTerminos(undefined);
          }}
          className={errorTerminos ? "text-error" : undefined}
          label={
            <>
              Acepto los{" "}
              <Link
                href={RUTAS.terminos}
                target="_blank"
                className="font-semibold text-secondary hover:underline"
              >
                términos de uso
              </Link>{" "}
              y la{" "}
              <Link
                href={RUTAS.privacidad}
                target="_blank"
                className="font-semibold text-secondary hover:underline"
              >
                política de privacidad
              </Link>
              .
            </>
          }
        />
        {errorTerminos && (
          <p
            role="alert"
            className="flex items-center gap-1 font-label-sm text-label-sm text-error"
          >
            <Icon name="error" size={14} filled />
            {errorTerminos}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          variant="primary"
          fullWidth
          trailingIcon="arrow_forward"
          loading={registro.isPending}
          loadingText="Creando cuenta…"
        >
          Crear cuenta ciudadana
        </Button>

        <p className="text-center font-body-sm text-body-sm text-on-surface-variant">
          ¿Ya tienes cuenta?{" "}
          <Link href={RUTAS.login} className="font-semibold text-secondary hover:text-primary">
            Iniciar sesión
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
