"use client";

import { api } from "@/lib/api";
import { useSesion } from "@/lib/session";
import { contactoSchema, esApiError, type ContactoInput } from "@abasto/contracts";
import { Alert, Button, Field, Icon, Input, Select, Textarea } from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";

export const ASUNTOS = [
  "Un dato no coincide con la farmacia",
  "Problema con mi cuenta",
  "Sugerencia",
  "Otro",
] as const;

const CAMPOS = ["nombre", "contacto", "asunto", "mensaje"] as const;
const VACIO: ContactoInput = { nombre: "", contacto: "", asunto: "", mensaje: "", sitioWeb: "" };

/** «Contáctenos»: el mensaje llega a la bandeja del administrador. */
export function ContactForm() {
  const sesion = useSesion();
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    getValues,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ContactoInput>({ resolver: zodResolver(contactoSchema), defaultValues: VACIO });

  // Con la sesión abierta, se rellena lo que ya sabemos de la persona
  useEffect(() => {
    if (!sesion) return;
    const { nombres, apellidos, correo } = sesion.usuario;
    if (!getValues("nombre")) setValue("nombre", `${nombres} ${apellidos}`.trim());
    if (!getValues("contacto")) setValue("contacto", correo);
  }, [sesion, getValues, setValue]);

  const envio = useMutation({
    mutationFn: (datos: ContactoInput) =>
      api.contacto.enviar(
        { ...datos, sitioWeb: datos.sitioWeb || null },
        // Con sesión, el mensaje queda ligado a la cuenta
        { token: sesion?.accessToken ?? null },
      ),
    onError: (error) => {
      if (esApiError(error)) {
        for (const campo of CAMPOS) {
          const texto = error.erroresPorCampo[campo]?.[0];
          if (texto) setError(campo, { type: "server", message: texto });
        }
        setErrorGeneral(error.message);
        return;
      }
      setErrorGeneral("No pudimos enviar el mensaje. Revisa tu conexión e inténtalo de nuevo.");
    },
  });

  if (envio.isSuccess) {
    return (
      <div
        role="status"
        className="flex flex-col items-start gap-space-md rounded-3xl bg-surface-container-lowest p-space-xl shadow-card"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success-container text-success">
          <Icon name="mark_email_read" size={28} />
        </span>
        <h2 className="font-headline-md text-headline-md text-primary">Recibimos tu mensaje</h2>
        <p className="font-body-md text-body-md text-on-surface-variant">
          El equipo de Abasto lo leerá y te responderá por el medio de contacto que indicaste.
        </p>
        <Button
          variant="tonal"
          onClick={() => {
            envio.reset();
            reset({ ...VACIO, nombre: getValues("nombre"), contacto: getValues("contacto") });
          }}
        >
          Enviar otro mensaje
        </Button>
      </div>
    );
  }

  const limpiar = (campo: (typeof CAMPOS)[number]) => ({
    onChange: () => {
      setErrorGeneral(undefined);
      clearErrors(campo);
    },
  });

  return (
    <form
      onSubmit={handleSubmit((datos) => {
        setErrorGeneral(undefined);
        envio.mutate(datos);
      })}
      noValidate
      className="flex flex-col gap-space-md rounded-3xl bg-surface-container-lowest p-space-lg shadow-card md:p-space-xl"
    >
      <h2 className="font-headline-md text-headline-md text-primary">Escríbenos</h2>
      {errorGeneral && (
        <Alert tone="error" title="No se envió el mensaje" description={errorGeneral} />
      )}
      <div className="grid gap-space-md sm:grid-cols-2">
        <Field label="Nombre" required error={errors.nombre?.message}>
          <Input
            {...register("nombre", limpiar("nombre"))}
            leadingIcon="person"
            autoComplete="name"
            state={errors.nombre ? "error" : "default"}
          />
        </Field>
        <Field
          label="Correo o teléfono"
          required
          hint="Para poder responderte."
          error={errors.contacto?.message}
        >
          <Input
            {...register("contacto", limpiar("contacto"))}
            leadingIcon="contact_mail"
            autoComplete="email"
            placeholder="usuario@correo.cu"
            state={errors.contacto ? "error" : "default"}
          />
        </Field>
      </div>
      <Field label="Asunto" required error={errors.asunto?.message}>
        <Controller
          control={control}
          name="asunto"
          render={({ field }) => (
            <Select
              value={field.value || undefined}
              onValueChange={(valor) => {
                field.onChange(valor);
                clearErrors("asunto");
              }}
              placeholder="Elige uno"
              options={ASUNTOS.map((asunto) => ({ value: asunto, label: asunto }))}
            />
          )}
        />
      </Field>
      <Field
        label="Mensaje"
        required
        hint="Si es sobre una farmacia o un medicamento, dinos cuál."
        error={errors.mensaje?.message}
      >
        <Textarea {...register("mensaje", limpiar("mensaje"))} rows={6} maxLength={2000} />
      </Field>
      {/* Trampa para programas automáticos: una persona no lo ve ni lo rellena */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Sitio web
          <input type="text" tabIndex={-1} autoComplete="off" {...register("sitioWeb")} />
        </label>
      </div>
      <Button
        type="submit"
        size="lg"
        leadingIcon="send"
        loading={envio.isPending}
        className="self-start"
      >
        Enviar mensaje
      </Button>
    </form>
  );
}
