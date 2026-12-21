"use client";

import { obtenerMunicipios, PROVINCIAS } from "@/config/territory";
import { api } from "@/lib/api";
import { actualizarUsuarioSesion } from "@/lib/session";
import { esApiError, perfilSchema, type PerfilDto, type PerfilInput } from "@abasto/contracts";
import { Alert, Button, Field, Icon, Input, Select, Skeleton } from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

interface AccountProfilePanelProps {
  name: string;
  email: string;
  role: string;
  /** Solo los ciudadanos editan su perfil aquí; el personal lo gestiona el administrador. */
  editable: boolean;
  accessToken: string;
}

const CAMPOS = ["nombres", "apellidos", "telefono", "provinciaId", "municipioId"] as const;

const aFormulario = (perfil: PerfilDto): PerfilInput => ({
  nombres: perfil.nombres,
  apellidos: perfil.apellidos,
  telefono: perfil.telefono ?? "",
  provinciaId: perfil.provinciaId ?? "",
  municipioId: perfil.municipioId ?? "",
});

export function AccountProfilePanel({
  name,
  email,
  role,
  editable,
  accessToken,
}: AccountProfilePanelProps) {
  return (
    <section className="flex flex-col gap-space-lg rounded-2xl bg-surface-container-lowest p-space-lg shadow-card-sm md:p-space-xl">
      <div className="flex items-center gap-space-sm">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container-low text-primary">
          <Icon name="badge" size={20} />
        </span>
        <div>
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Datos de la cuenta</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {editable
              ? "Mantén tus datos al día. El correo no se puede cambiar: es con lo que inicias sesión."
              : "Información asociada a tu sesión de Abasto"}
          </p>
        </div>
      </div>
      {editable ? (
        <ProfileForm email={email} accessToken={accessToken} />
      ) : (
        <>
          <dl className="grid gap-space-md md:grid-cols-2">
            <AccountField icon="person" label="Nombre completo" value={name} />
            <AccountField icon="mail" label="Correo electrónico" value={email} />
            <AccountField icon="verified_user" label="Tipo de cuenta" value={role} />
          </dl>
          <Alert
            tone="info"
            icon="info"
            description="Los datos de las cuentas del personal los actualiza el administrador del sistema."
          />
        </>
      )}
    </section>
  );
}

function ProfileForm({ email, accessToken }: { email: string; accessToken: string }) {
  const queryClient = useQueryClient();
  const [guardado, setGuardado] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const perfil = useQuery({
    queryKey: ["cuenta", "perfil"],
    queryFn: ({ signal }) => api.cuenta.perfil({ signal, token: accessToken }),
  });
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<PerfilInput>({
    resolver: zodResolver(perfilSchema),
    defaultValues: { nombres: "", apellidos: "", telefono: "", provinciaId: "", municipioId: "" },
  });
  const provinciaId = useWatch({ control, name: "provinciaId" });

  // Cuando llegan los datos, el formulario parte de lo guardado
  useEffect(() => {
    if (perfil.data) reset(aFormulario(perfil.data));
  }, [perfil.data, reset]);

  const guardar = useMutation({
    mutationFn: (datos: PerfilInput) =>
      api.cuenta.actualizarPerfil(
        { ...datos, telefono: datos.telefono.trim() || null },
        { token: accessToken },
      ),
    onSuccess: (actualizado) => {
      queryClient.setQueryData(["cuenta", "perfil"], actualizado);
      reset(aFormulario(actualizado));
      // El nombre también se muestra en la cabecera del portal
      actualizarUsuarioSesion({
        nombres: actualizado.nombres,
        apellidos: actualizado.apellidos,
        provinciaId: actualizado.provinciaId,
        municipioId: actualizado.municipioId,
      });
      setGuardado(true);
    },
    onError: (error) => {
      if (esApiError(error)) {
        if (error.status === 401) {
          setErrorGeneral("Tu sesión caducó. Vuelve a iniciar sesión para guardar los cambios.");
          return;
        }
        for (const campo of CAMPOS) {
          const texto = error.erroresPorCampo[campo]?.[0];
          if (texto) setError(campo, { type: "server", message: texto });
        }
        setErrorGeneral(error.message);
        return;
      }
      setErrorGeneral("No pudimos guardar los cambios. Revisa tu conexión e inténtalo de nuevo.");
    },
  });

  if (perfil.isLoading) return <Skeleton className="h-72 w-full rounded-xl" />;
  if (perfil.isError)
    return (
      <Alert
        tone="error"
        title="No se pudieron cargar tus datos"
        description="Si tu sesión es antigua, vuelve a iniciarla."
        actions={
          <Button variant="tonal" size="sm" onClick={() => void perfil.refetch()}>
            Reintentar
          </Button>
        }
      />
    );

  const limpiar = (campo: (typeof CAMPOS)[number]) => ({
    onChange: () => {
      setGuardado(false);
      setErrorGeneral(undefined);
      clearErrors(campo);
    },
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((datos) => {
        setErrorGeneral(undefined);
        guardar.mutate(datos);
      })}
      className="flex flex-col gap-space-md"
    >
      {guardado && (
        <Alert tone="success" title="Datos guardados" onDismiss={() => setGuardado(false)} />
      )}
      {errorGeneral && (
        <Alert tone="error" title="No se guardaron los cambios" description={errorGeneral} />
      )}
      <div className="grid gap-space-md md:grid-cols-2">
        <Field label="Nombres" required error={errors.nombres?.message}>
          <Input {...register("nombres", limpiar("nombres"))} autoComplete="given-name" />
        </Field>
        <Field label="Apellidos" required error={errors.apellidos?.message}>
          <Input {...register("apellidos", limpiar("apellidos"))} autoComplete="family-name" />
        </Field>
        <Field label="Correo electrónico" hint="No se puede cambiar.">
          <Input value={email} readOnly disabled leadingIcon="lock" />
        </Field>
        <Field label="Teléfono" hint="Opcional." error={errors.telefono?.message}>
          <Input
            {...register("telefono", limpiar("telefono"))}
            type="tel"
            autoComplete="tel"
            placeholder="5 123 4567"
          />
        </Field>
        <Field label="Provincia" required error={errors.provinciaId?.message}>
          <Controller
            control={control}
            name="provinciaId"
            render={({ field }) => (
              <Select
                value={field.value || undefined}
                onValueChange={(valor) => {
                  field.onChange(valor);
                  setValue("municipioId", "", { shouldDirty: true });
                  setGuardado(false);
                  clearErrors("provinciaId");
                }}
                placeholder="Elige tu provincia"
                options={PROVINCIAS.map((p) => ({ value: p.id, label: p.nombre }))}
              />
            )}
          />
        </Field>
        <Field
          label="Municipio"
          required
          hint="Se usa para mostrarte primero las farmacias cercanas."
          error={errors.municipioId?.message}
        >
          <Controller
            control={control}
            name="municipioId"
            render={({ field }) => (
              <Select
                value={field.value || undefined}
                onValueChange={(valor) => {
                  field.onChange(valor);
                  setGuardado(false);
                  clearErrors("municipioId");
                }}
                disabled={!provinciaId}
                placeholder="Elige tu municipio"
                options={obtenerMunicipios(provinciaId).map((m) => ({
                  value: m.id,
                  label: m.nombre,
                }))}
              />
            )}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-space-sm">
        <Button type="submit" leadingIcon="save" loading={guardar.isPending} disabled={!isDirty}>
          Guardar cambios
        </Button>
        {isDirty && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => perfil.data && reset(aFormulario(perfil.data))}
          >
            Descartar
          </Button>
        )}
      </div>
    </form>
  );
}

function AccountField({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-start gap-space-sm rounded-xl bg-surface-container-low p-space-md">
      <Icon name={icon} size={20} className="mt-0.5 shrink-0 text-secondary" />
      <div className="min-w-0">
        <dt className="font-label-sm text-label-sm text-on-surface-variant">{label}</dt>
        <dd className="mt-1 break-words font-body-md text-body-md font-medium text-on-surface">
          {value || "No disponible"}
        </dd>
      </div>
    </div>
  );
}
