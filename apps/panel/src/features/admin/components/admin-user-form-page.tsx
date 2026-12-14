"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import {
  crearAdminUserFormSchema,
  type AdminUserFormValues,
  type OpcionesUsuarioAdmin,
  type UsuarioAdminDto,
} from "@abasto/contracts";
import {
  Alert,
  Breadcrumbs,
  Button,
  Field,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Spinner,
} from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { mensajeDeError, nombreCompleto } from "../lib";
import { DeactivateUserDialog } from "./deactivate-user-dialog";
import { FormSection } from "./form-section";
import { RolePicker } from "./role-picker";
import { TemporaryPasswordField } from "./temporary-password-field";

export function AdminUserFormPage({ userId }: { userId?: string }) {
  const router = useRouter();
  const esquema = useMemo(() => crearAdminUserFormSchema(Boolean(userId)), [userId]);
  const {
    control,
    register,
    reset,
    setError: setFormError,
    setValue,
    handleSubmit,
    formState: { errors: errores },
  } = useForm<AdminUserFormValues>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombres: "",
      apellidos: "",
      carnetIdentidad: "",
      correo: "",
      telefono: "",
      estado: "ACTIVO",
      rol: "",
      provinciaId: "",
      municipioId: "",
      farmaciaId: "",
      almacenId: "",
      direccion: "",
      contrasenaTemporal: "",
    },
  });
  const [opciones, setOpciones] = useState<OpcionesUsuarioAdmin | null>(null);
  const [provincias, setProvincias] = useState<{ id: string; nombre: string }[]>([]);
  const [usuario, setUsuario] = useState<UsuarioAdminDto | null>(null);
  const [confirmarEliminacion, setConfirmarEliminacion] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rol = useWatch({ control, name: "rol" });
  const provinciaId = useWatch({ control, name: "provinciaId" });
  const contrasena = useWatch({ control, name: "contrasenaTemporal" });
  const provinciaNombre = provincias.find((provincia) => provincia.id === provinciaId)?.nombre;
  const municipiosDisponibles =
    opciones?.municipios.filter((municipio) => municipio.contexto === provinciaNombre) ?? [];

  useEffect(() => {
    let cancelado = false;
    async function cargar() {
      try {
        const [opcionesCargadas, provinciasCargadas, usuarioCargado] = await Promise.all([
          api.admin.opcionesUsuarios(),
          api.territorio.provincias(),
          userId ? api.admin.obtenerUsuario(userId) : Promise.resolve(null),
        ]);
        if (cancelado) return;
        setOpciones(opcionesCargadas);
        setProvincias(provinciasCargadas);
        setUsuario(usuarioCargado);
        const municipio = opcionesCargadas.municipios.find(
          (opcion) => opcion.id === usuarioCargado?.municipioId,
        );
        reset({
          nombres: usuarioCargado?.nombres ?? "",
          apellidos: usuarioCargado?.apellidos ?? "",
          carnetIdentidad: usuarioCargado?.carnetIdentidad ?? "",
          correo: usuarioCargado?.correo ?? "",
          telefono: usuarioCargado?.telefono ?? "",
          estado: usuarioCargado?.estado ?? "ACTIVO",
          rol: usuarioCargado?.rol ?? "",
          provinciaId:
            usuarioCargado?.provinciaId ??
            provinciasCargadas.find((provincia) => provincia.nombre === municipio?.contexto)?.id ??
            "",
          municipioId: usuarioCargado?.municipioId ?? "",
          farmaciaId: usuarioCargado?.farmaciaId ?? "",
          almacenId: usuarioCargado?.almacenId ?? "",
          direccion: usuarioCargado?.direccion ?? "",
          contrasenaTemporal: "",
        });
      } catch (e) {
        if (!cancelado) setError(mensajeDeError(e));
      } finally {
        if (!cancelado) setCargando(false);
      }
    }
    void cargar();
    return () => {
      cancelado = true;
    };
  }, [userId, reset]);

  async function guardar(datos: AdminUserFormValues) {
    if (!datos.rol || datos.rol === "CIUDADANO") {
      setFormError("rol", { type: "required", message: "Selecciona un rol institucional." });
      return;
    }

    setError(null);
    setGuardando(true);
    try {
      const datosComunes = {
        correo: datos.correo,
        nombres: datos.nombres,
        apellidos: datos.apellidos,
        rol: datos.rol,
        farmaciaId: datos.rol === "PERSONAL_FARMACIA" ? datos.farmaciaId || null : null,
        almacenId: datos.rol === "PERSONAL_ALMACEN" ? datos.almacenId || null : null,
        municipioId: datos.rol === "SUPERVISOR_MUNICIPAL" ? datos.municipioId || null : null,
        telefono: datos.telefono || null,
        carnetIdentidad: datos.carnetIdentidad || null,
        provinciaId: datos.provinciaId || null,
        direccion: datos.direccion || null,
      };

      if (userId) {
        await api.admin.actualizarUsuario(userId, {
          ...datosComunes,
          estado: datos.estado,
          contrasenaTemporal: datos.contrasenaTemporal || null,
        });
      } else {
        await api.admin.crearUsuario({
          ...datosComunes,
          contrasenaTemporal: datos.contrasenaTemporal,
        });
      }
      router.push(RUTAS.usuarios);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminarUsuario() {
    if (!userId) return;
    setError(null);
    try {
      await api.admin.eliminarUsuario(userId);
      router.push(RUTAS.usuarios);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  if (cargando) {
    return (
      <div className="flex justify-center py-space-3xl">
        <Spinner size="lg" label="Cargando datos del usuario" />
      </div>
    );
  }

  if (!opciones || (userId && !usuario)) {
    return (
      <Alert
        tone="error"
        title="No se pudo abrir el formulario"
        description={error ?? "Usuario no encontrado."}
        actions={
          <Button asChild variant="tonal" size="sm">
            <Link href={RUTAS.usuarios}>Volver a usuarios</Link>
          </Button>
        }
      />
    );
  }

  const aOpciones = (lista: { id: string; nombre: string }[]) =>
    lista.map((item) => ({ value: item.id, label: item.nombre }));
  const titulo = usuario ? nombreCompleto(usuario) : "Crear usuario";

  return (
    <div className="flex flex-col gap-space-lg">
      <Breadcrumbs
        items={[{ label: "Usuarios", href: RUTAS.usuarios }, { label: titulo }]}
        linkComponent={Link}
      />
      <PageHeader
        title={titulo}
        description={
          usuario
            ? "Actualiza sus datos, su rol y la unidad donde trabaja."
            : "Da acceso al panel a una persona y asígnale su rol."
        }
        actions={
          usuario &&
          usuario.estado !== "INACTIVO" && (
            <Button
              variant="danger-soft"
              leadingIcon="person_remove"
              onClick={() => setConfirmarEliminacion(true)}
            >
              Eliminar usuario
            </Button>
          )
        }
      />

      <form
        noValidate
        onSubmit={handleSubmit(guardar)}
        className="divide-y divide-outline-variant/40 rounded-2xl bg-surface-container-lowest p-space-lg shadow-card md:p-space-xl"
      >
        <FormSection
          title="Datos personales"
          description="El correo es con el que iniciará sesión."
        >
          <div className="grid gap-space-md sm:grid-cols-2">
            <Field label="Nombres" required error={errores.nombres?.message}>
              <Input {...register("nombres")} placeholder="Ej. Claudia" autoComplete="off" />
            </Field>
            <Field label="Apellidos" required error={errores.apellidos?.message}>
              <Input {...register("apellidos")} placeholder="Ej. Pérez Mesa" autoComplete="off" />
            </Field>
            <Field
              label="Correo institucional"
              required
              error={errores.correo?.message}
              className="sm:col-span-2"
            >
              <Input
                {...register("correo")}
                type="email"
                leadingIcon="alternate_email"
                placeholder="usuario@minsap.cu"
                autoComplete="off"
              />
            </Field>
            <Field
              label="Carné de identidad"
              error={errores.carnetIdentidad?.message}
              hint="11 dígitos"
            >
              <Input {...register("carnetIdentidad")} inputMode="numeric" maxLength={11} />
            </Field>
            <Field label="Teléfono" error={errores.telefono?.message}>
              <Input {...register("telefono")} type="tel" placeholder="+53 5555 5555" />
            </Field>
          </div>
        </FormSection>

        <FormSection title="Rol" description="Define qué área del panel verá y qué podrá hacer.">
          <RolePicker registro={register("rol")} error={errores.rol?.message} />
        </FormSection>

        <FormSection
          title="Unidad y ubicación"
          description="Dónde trabaja. Los campos obligatorios dependen del rol elegido."
        >
          <div className="grid gap-space-md sm:grid-cols-2">
            {rol === "PERSONAL_FARMACIA" && (
              <Field
                label="Farmacia"
                required
                error={errores.farmaciaId?.message}
                className="sm:col-span-2"
              >
                <Controller
                  control={control}
                  name="farmaciaId"
                  render={({ field }) => (
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      placeholder="Selecciona una farmacia"
                      options={aOpciones(opciones.farmacias)}
                    />
                  )}
                />
              </Field>
            )}
            {rol === "PERSONAL_ALMACEN" && (
              <Field
                label="Almacén"
                required
                error={errores.almacenId?.message}
                className="sm:col-span-2"
              >
                <Controller
                  control={control}
                  name="almacenId"
                  render={({ field }) => (
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      placeholder="Selecciona un almacén"
                      options={aOpciones(opciones.almacenes)}
                    />
                  )}
                />
              </Field>
            )}
            <Field label="Provincia" required={rol === "SUPERVISOR_MUNICIPAL"}>
              <Controller
                control={control}
                name="provinciaId"
                render={({ field }) => (
                  <Select
                    value={field.value || undefined}
                    onValueChange={(value) => {
                      field.onChange(value);
                      setValue("municipioId", "");
                    }}
                    onBlur={field.onBlur}
                    placeholder="Selecciona una provincia"
                    options={aOpciones(provincias)}
                  />
                )}
              />
            </Field>
            {rol === "SUPERVISOR_MUNICIPAL" && (
              <Field label="Municipio que supervisa" required error={errores.municipioId?.message}>
                <Controller
                  control={control}
                  name="municipioId"
                  render={({ field }) => (
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      disabled={!provinciaId}
                      placeholder={
                        provinciaId ? "Selecciona un municipio" : "Primero elige la provincia"
                      }
                      options={aOpciones(municipiosDisponibles)}
                    />
                  )}
                />
              </Field>
            )}
            <Field label="Dirección" error={errores.direccion?.message} className="sm:col-span-2">
              <Input {...register("direccion")} placeholder="Calle, número y entrecalles" />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Acceso"
          description={
            usuario
              ? "Cambia el estado de la cuenta o asígnale otra contraseña."
              : "Comparte la contraseña con la persona por un medio seguro: Abasto no la envía."
          }
        >
          <div className="flex flex-col gap-space-lg">
            {usuario && (
              <Controller
                control={control}
                name="estado"
                render={({ field }) => (
                  <SegmentedControl
                    aria-label="Estado de la cuenta"
                    value={field.value}
                    onValueChange={field.onChange}
                    className="grid grid-cols-2 sm:grid-cols-4"
                    items={[
                      { value: "ACTIVO", label: "Activo" },
                      { value: "PENDIENTE_VERIFICACION", label: "Pendiente" },
                      { value: "INACTIVO", label: "Inactivo" },
                      { value: "BLOQUEADO", label: "Bloqueado" },
                    ]}
                  />
                )}
              />
            )}
            <TemporaryPasswordField
              registro={register("contrasenaTemporal")}
              valor={contrasena}
              error={errores.contrasenaTemporal?.message}
              opcional={Boolean(usuario)}
              onGenerar={(nueva) =>
                setValue("contrasenaTemporal", nueva, { shouldDirty: true, shouldValidate: true })
              }
            />
          </div>
        </FormSection>

        <div className="flex flex-col gap-space-md pt-space-lg">
          {error && <Alert tone="error" title="No se pudo guardar" description={error} />}
          <div className="flex flex-col-reverse justify-end gap-space-sm sm:flex-row">
            <Button asChild variant="tonal" size="lg">
              <Link href={RUTAS.usuarios}>Cancelar</Link>
            </Button>
            <Button type="submit" size="lg" loading={guardando} loadingText="Guardando…">
              {usuario ? "Guardar cambios" : "Crear usuario"}
            </Button>
          </div>
        </div>
      </form>

      <DeactivateUserDialog
        usuario={usuario}
        open={confirmarEliminacion}
        onOpenChange={setConfirmarEliminacion}
        onConfirm={eliminarUsuario}
      />
    </div>
  );
}
