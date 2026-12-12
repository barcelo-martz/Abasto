"use client";

import { api } from "@/lib/api";
import type {
  AdminUserFormValues,
  OpcionesUsuarioAdmin,
  RolUsuario,
  UsuarioAdminDto,
} from "@abasto/contracts";
import { ApiError, crearAdminUserFormSchema } from "@abasto/contracts";
import {
  Alert,
  ConfirmDialog,
  Spinner,
  Button as UiButton,
  Input as UiInput,
  Select as UiSelect,
} from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

const roles: { value: RolUsuario; label: string }[] = [
  { value: "PERSONAL_FARMACIA", label: "Farmacia" },
  { value: "PERSONAL_ALMACEN", label: "Almacén" },
  { value: "SUPERVISOR_MUNICIPAL", label: "Supervisor Municipal" },
  { value: "ADMINISTRADOR", label: "Administrador" },
];

function messageOf(error: unknown) {
  if (error instanceof ApiError) {
    const errores = Object.values(error.erroresPorCampo).flat().join(" ");
    const referencia = error.traceId ? ` Referencia: ${error.traceId}` : ` (HTTP ${error.status})`;
    return errores || `${error.message}${referencia}`;
  }
  return error instanceof Error ? error.message : "No se pudo completar la operación.";
}

function generarContrasena() {
  const caracteres = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*";
  const aleatorios = new Uint32Array(16);
  crypto.getRandomValues(aleatorios);
  return Array.from(aleatorios, (numero) => caracteres[numero % caracteres.length]).join("");
}

function ErrorText({ message }: { message?: string }) {
  return message ? (
    <span className="font-label-sm text-label-sm text-error" role="alert">
      {message}
    </span>
  ) : null;
}

function messageOfFieldError(error: unknown) {
  if (typeof error !== "object" || error === null || !("message" in error)) return undefined;
  return typeof error.message === "string" ? error.message : undefined;
}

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
    formState: { errors: erroresFormulario },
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
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const rol = useWatch({ control, name: "rol" });
  const provinciaId = useWatch({ control, name: "provinciaId" });
  const municipioId = useWatch({ control, name: "municipioId" });
  const contrasena = useWatch({ control, name: "contrasenaTemporal" });
  const estado = useWatch({ control, name: "estado" });
  const provinciaNombre = provincias.find((provincia) => provincia.id === provinciaId)?.nombre;
  const municipiosDisponibles =
    opciones?.municipios.filter((municipio) => municipio.contexto === provinciaNombre) ?? [];
  const rolLabel = roles.find((item) => item.value === rol)?.label ?? "Sin rol seleccionado";
  const rolDescripcion =
    rol === "PERSONAL_FARMACIA"
      ? "Operación de dispensación y administración de la farmacia asignada."
      : rol === "PERSONAL_ALMACEN"
        ? "Operación logística y administración del almacén asignado."
        : rol === "SUPERVISOR_MUNICIPAL"
          ? "Supervisión de las unidades farmacéuticas del municipio asignado."
          : rol === "ADMINISTRADOR"
            ? "Administración de cuentas institucionales y configuración autorizada."
            : "Selecciona un rol para revisar su alcance.";
  const nombreMunicipio =
    municipiosDisponibles.find((municipio) => municipio.id === municipioId)?.nombre ??
    usuario?.municipioNombre ??
    "Sin municipio asignado";
  const erroresVisibles = Object.values(erroresFormulario)
    .map(messageOfFieldError)
    .filter((mensaje): mensaje is string => typeof mensaje === "string");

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
        if (!cancelado) setError(messageOf(e));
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
      router.push("/admin/usuarios");
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminarUsuario() {
    if (!userId) return;
    setError(null);
    setEliminando(true);
    try {
      await api.admin.eliminarUsuario(userId);
      router.push("/admin/usuarios");
    } catch (e) {
      setError(messageOf(e));
      setConfirmarEliminacion(false);
    } finally {
      setEliminando(false);
    }
  }

  if (cargando) {
    return (
      <main className="w-full pt-16 bg-background px-gutter-lg py-gutter flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" label="Cargando datos del usuario" />
      </main>
    );
  }

  if (!opciones || (userId && !usuario)) {
    return (
      <main className="w-full pt-16 bg-background px-gutter-lg py-gutter">
        <Alert
          tone="error"
          title="No se pudo abrir el formulario"
          description={error ?? "Usuario no encontrado."}
        />
      </main>
    );
  }

  return (
    <main className="w-full pt-16 bg-background px-gutter-lg py-gutter">
      <div className="flex flex-col w-full">
        {/* <!-- Dynamic Notification Toast Container --> */}
        <div
          className="fixed bottom-6 right-8 z-50 flex flex-col gap-2 pointer-events-none"
          id="toast-container"
        ></div>
        {/* <!-- Breadcrumb Navigation --> */}
        <nav
          aria-label="Ruta de navegación"
          className="flex items-center gap-space-xs text-on-surface-variant font-label-sm text-label-sm mb-space-sm"
        >
          <Link className="flex items-center gap-1 hover:text-primary transition-colors" href="#">
            <span className="material-symbols-outlined text-[16px]">home</span>
            <span>Inicio</span>
          </Link>
          <span className="material-symbols-outlined text-[14px] text-outline">chevron_right</span>
          <Link className="hover:text-primary transition-colors" href="#">
            Gestión de Usuarios
          </Link>
          <span className="material-symbols-outlined text-[14px] text-outline">chevron_right</span>
          <span className="text-primary font-semibold text-label-sm">
            Nuevo Funcionario Institucional
          </span>
        </nav>
        {/* <!-- Header Section with Actions --> */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-space-md pb-space-lg mb-space-lg border-b border-surface-container-high">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-space-sm">
              <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">
                {userId ? "Editar Usuario Institucional" : "Crear Nuevo Usuario Institucional"}
              </h1>
              <span className="px-space-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm">
                {userId ? "Edición" : "Alta"}
              </span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-3xl">
              {userId
                ? "Actualiza los datos institucionales, el rol y la asignación del usuario."
                : "Alta de credenciales y asignación de permisos institucionales."}
            </p>
          </div>
          <div className="flex items-center gap-space-sm shrink-0">
            <UiButton
              className="px-space-md py-2.5 rounded-xl bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface font-label-md text-label-md transition-all shadow-sm"
              onClick={() => router.push("/admin/usuarios")}
              variant="secondary"
            >
              Cancelar
            </UiButton>
            {userId && (
              <UiButton
                onClick={() => setConfirmarEliminacion(true)}
                variant="danger-soft"
                leadingIcon="person_remove"
              >
                Eliminar usuario
              </UiButton>
            )}
            <UiButton
              className="px-space-lg py-2.5 rounded-xl bg-gradient-to-r from-primary-container via-primary to-primary text-on-primary font-label-md text-label-md shadow-md hover:shadow-lg hover:brightness-110 active:scale-[0.99] transition-all"
              disabled={guardando}
              form="user-creation-form"
              loading={guardando}
              loadingText="Guardando..."
              leadingIcon="how_to_reg"
              type="submit"
            >
              Guardar Usuario
            </UiButton>
          </div>
        </header>
        {/* <!-- Main Grid Layout (2/3 + 1/3) --> */}
        <form
          className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg w-full items-start"
          id="user-creation-form"
          onSubmit={handleSubmit(guardar)}
        >
          {(error || erroresVisibles.length > 0) && (
            <div className="lg:col-span-12">
              <Alert
                tone="error"
                title={error ? "No se pudo guardar" : "Revisa los datos del formulario"}
                description={error ?? erroresVisibles.join(" ")}
              />
            </div>
          )}
          {/* <!-- LEFT COLUMN: Main Form Inputs (8 cols) --> */}
          <div className="lg:col-span-8 flex flex-col gap-space-lg">
            {/* <!-- BLOQUE 1: Datos Personales y Credenciales Oficiales --> */}
            <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between pb-space-xs">
                <div className="flex items-center gap-space-sm">
                  <div className="w-8 h-8 rounded-lg bg-surface-container-high text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">badge</span>
                  </div>
                  <div>
                    <h2 className="font-headline-sm text-headline-sm text-primary">
                      Datos Personales y Credenciales Oficiales
                    </h2>
                    <p className="font-label-sm text-label-sm text-on-surface-variant">
                      Información personal asociada a la cuenta institucional
                    </p>
                  </div>
                </div>
                <span className="font-numeric-data text-numeric-data text-secondary flex items-center gap-1 font-semibold">
                  <span className="material-symbols-outlined text-[16px]">verified_user</span>{" "}
                  Perfil de usuario
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md pt-space-xs">
                {/* <!-- Nombres y Apellidos --> */}
                <div className="flex flex-col gap-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold flex items-center justify-between"
                    htmlFor="nombres"
                  >
                    <span>Nombres</span>
                    <span className="text-error text-label-sm">* Requerido</span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">
                      person
                    </span>
                    <UiInput
                      className="w-full bg-surface-container-low text-on-surface pl-11 pr-4 py-3 rounded-lg font-body-sm text-body-sm outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary transition-all"
                      id="nombres"
                      placeholder="Ej. Dayami Morales"
                      type="text"
                      {...register("nombres")}
                    />
                  </div>
                  <ErrorText message={erroresFormulario.nombres?.message} />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold flex items-center justify-between"
                    htmlFor="apellidos"
                  >
                    <span>Apellidos</span>
                    <span className="text-error text-label-sm">* Requerido</span>
                  </label>
                  <UiInput
                    className="w-full bg-surface-container-low text-on-surface px-4 py-3 rounded-lg font-body-sm text-body-sm outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary transition-all"
                    id="apellidos"
                    placeholder="Ej. Morales Guerra"
                    type="text"
                    {...register("apellidos")}
                  />
                  <ErrorText message={erroresFormulario.apellidos?.message} />
                </div>
                {/* <!-- Carné de Identidad --> */}
                <div className="flex flex-col gap-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold flex items-center justify-between"
                    htmlFor="nationalId"
                  >
                    <span>Carné de Identidad (11 dígitos)</span>
                    <span
                      className="font-numeric-data text-secondary text-label-sm font-semibold"
                      id="ci-validation-label"
                    >
                      Válido • 12 Abr 1989
                    </span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">
                      id_card
                    </span>
                    <UiInput
                      className="w-full bg-surface-container-low font-numeric-data text-numeric-data text-on-surface pl-11 pr-10 py-3 rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary tracking-wider"
                      id="nationalId"
                      maxLength={11}
                      type="text"
                      {...register("carnetIdentidad")}
                    />
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-secondary text-[20px]">
                      check_circle
                    </span>
                  </div>
                  <span className="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">calendar_today</span>{" "}
                    Debe contener 11 dígitos
                  </span>
                  <ErrorText message={erroresFormulario.carnetIdentidad?.message} />
                </div>
                {/* <!-- Correo Institucional --> */}
                <div className="flex flex-col gap-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold flex items-center justify-between"
                    htmlFor="institutionalEmail"
                  >
                    <span>Correo Institucional ZunZun / MINSAP</span>
                    <span className="text-error text-label-sm">* Requerido</span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">
                      alternate_email
                    </span>
                    <UiInput
                      className="w-full bg-surface-container-low text-on-surface pl-11 pr-4 py-3 rounded-lg font-body-sm text-body-sm outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary transition-all"
                      id="institutionalEmail"
                      placeholder="usuario@hab.minsap.cu"
                      type="email"
                      {...register("correo")}
                    />
                  </div>
                  <ErrorText message={erroresFormulario.correo?.message} />
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Correo utilizado para iniciar sesión
                  </span>
                </div>
                {/* <!-- Teléfono Móvil Corporativo --> */}
                <div className="flex flex-col gap-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold"
                    htmlFor="workPhone"
                  >
                    Teléfono de contacto
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">
                      smartphone
                    </span>
                    <UiInput
                      className="w-full bg-surface-container-low font-numeric-data text-numeric-data text-on-surface pl-11 pr-4 py-3 rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary transition-all"
                      id="workPhone"
                      placeholder="+53 5XXX-XXXX"
                      type="tel"
                      {...register("telefono")}
                    />
                  </div>
                  <ErrorText message={erroresFormulario.telefono?.message} />
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Número telefónico asociado al perfil
                  </span>
                </div>
                {/* <!-- Estado de la Cuenta --> */}
                <div className="flex flex-col gap-1">
                  <label className="font-label-sm text-label-sm text-on-surface font-semibold">
                    Estado Operativo de la Cuenta
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-surface-container-low p-1 rounded-lg">
                    <label
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md cursor-pointer select-none ${estado === "ACTIVO" ? "bg-surface-container-lowest text-secondary shadow-xs" : "text-on-surface-variant"}`}
                    >
                      <input
                        className="hidden"
                        {...register("estado")}
                        type="radio"
                        value="ACTIVO"
                      />
                      <span className="w-2.5 h-2.5 rounded-full bg-secondary ring-2 ring-secondary-container"></span>
                      <span className="font-label-sm text-label-sm font-semibold">Activo</span>
                    </label>
                    <label
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md cursor-pointer select-none transition-colors ${estado === "PENDIENTE_VERIFICACION" ? "bg-surface-container-lowest text-secondary shadow-xs" : "hover:bg-surface-container-high text-on-surface-variant"}`}
                    >
                      <input
                        className="hidden"
                        {...register("estado")}
                        type="radio"
                        value="PENDIENTE_VERIFICACION"
                      />
                      <span className="w-2.5 h-2.5 rounded-full bg-warning"></span>
                      <span className="font-label-sm text-label-sm">Pendiente</span>
                    </label>
                    <label
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md cursor-pointer select-none transition-colors ${estado === "INACTIVO" ? "bg-surface-container-lowest text-secondary shadow-xs" : "hover:bg-surface-container-high text-on-surface-variant"}`}
                    >
                      <input
                        className="hidden"
                        {...register("estado")}
                        type="radio"
                        value="INACTIVO"
                      />
                      <span className="w-2.5 h-2.5 rounded-full bg-outline"></span>
                      <span className="font-label-sm text-label-sm">Inactivo</span>
                    </label>
                    <label
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md cursor-pointer select-none transition-colors ${estado === "BLOQUEADO" ? "bg-surface-container-lowest text-secondary shadow-xs" : "hover:bg-surface-container-high text-on-surface-variant"}`}
                    >
                      <input
                        className="hidden"
                        {...register("estado")}
                        type="radio"
                        value="BLOQUEADO"
                      />
                      <span className="w-2.5 h-2.5 rounded-full bg-tertiary-container"></span>
                      <span className="font-label-sm text-label-sm">Bloqueado</span>
                    </label>
                  </div>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Determina acceso inmediato a la API de Abasto
                  </span>
                </div>
              </div>
            </section>
            {/* <!-- BLOQUE 2: Selector de Rol Institucional como Tarjetas Visuales --> */}
            <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between pb-space-xs">
                <div className="flex items-center gap-space-sm">
                  <div className="w-8 h-8 rounded-lg bg-surface-container-high text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">
                      admin_panel_settings
                    </span>
                  </div>
                  <div>
                    <h2 className="font-headline-sm text-headline-sm text-primary">
                      Perfil Funcional y Nivel de Privilegios
                    </h2>
                    <p className="font-label-sm text-label-sm text-on-surface-variant">
                      Seleccione la plantilla de permisos basada en responsabilidades sanitarias
                    </p>
                  </div>
                </div>
                <span className="px-space-xs py-0.5 rounded bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
                  Puesto: Auditor de Territorio
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
                {/* <!-- Tarjeta 1: Farmacia / Dispensador --> */}
                <div
                  className={`group relative cursor-pointer rounded-xl p-space-md ${rol === "PERSONAL_FARMACIA" ? "bg-surface-container-high shadow-md" : "bg-surface-container-low hover:bg-surface-container hover:shadow-md"} transition-all flex flex-col justify-between gap-space-sm`}
                  id="role-card-farmacia"
                  onClick={() => setValue("rol", "PERSONAL_FARMACIA", { shouldValidate: true })}
                  role="radio"
                  aria-checked={rol === "PERSONAL_FARMACIA"}
                  tabIndex={0}
                >
                  <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-lg bg-surface-container-lowest flex items-center justify-center text-primary group-hover:text-secondary transition-colors">
                      <span className="material-symbols-outlined text-[24px]">local_pharmacy</span>
                    </div>
                    <div
                      className={`${rol === "PERSONAL_FARMACIA" ? "flex" : "hidden"} w-6 h-6 rounded-full bg-secondary text-on-secondary items-center justify-center`}
                      id="check-farmacia"
                    >
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-headline-sm text-headline-sm text-primary mb-1">
                      Farmacia
                    </h3>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      Dispensación comunitaria, registro diario de ventas normadas, recepción de
                      remesas y alertas locales de stock.
                    </p>
                  </div>
                  <div className="pt-2 flex items-center gap-1 font-label-sm text-label-sm text-outline">
                    <span className="material-symbols-outlined text-[16px]">point_of_sale</span>
                    <span>Acceso de punto de despacho</span>
                  </div>
                </div>
                {/* <!-- Tarjeta 2: Almacén / Logística --> */}
                <div
                  className={`group relative cursor-pointer rounded-xl p-space-md ${rol === "PERSONAL_ALMACEN" ? "bg-surface-container-high shadow-md" : "bg-surface-container-low hover:bg-surface-container hover:shadow-md"} transition-all flex flex-col justify-between gap-space-sm`}
                  id="role-card-almacen"
                  onClick={() => setValue("rol", "PERSONAL_ALMACEN", { shouldValidate: true })}
                  role="radio"
                  aria-checked={rol === "PERSONAL_ALMACEN"}
                  tabIndex={0}
                >
                  <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-lg bg-surface-container-lowest flex items-center justify-center text-primary group-hover:text-secondary transition-colors">
                      <span className="material-symbols-outlined text-[24px]">inventory_2</span>
                    </div>
                    <div
                      className={`${rol === "PERSONAL_ALMACEN" ? "flex" : "hidden"} w-6 h-6 rounded-full bg-secondary text-on-secondary items-center justify-center`}
                      id="check-almacen"
                    >
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-headline-sm text-headline-sm text-primary mb-1">Almacén</h3>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      Recepción en droguerías (ENSUME), entrada de mercancías, generación de
                      manifiestos y despacho territorial.
                    </p>
                  </div>
                  <div className="pt-2 flex items-center gap-1 font-label-sm text-label-sm text-outline">
                    <span className="material-symbols-outlined text-[16px]">local_shipping</span>
                    <span>Cadena de suministro y lotes</span>
                  </div>
                </div>
                {/* <!-- Tarjeta 3: Supervisor Municipal / Provincial [SELECCIONADA] --> */}
                <div
                  className={`group relative cursor-pointer rounded-xl p-space-md ${rol === "SUPERVISOR_MUNICIPAL" ? "bg-surface-container-high shadow-md" : "bg-surface-container-low hover:bg-surface-container hover:shadow-md"} transition-all flex flex-col justify-between gap-space-sm`}
                  id="role-card-supervisor"
                  onClick={() => setValue("rol", "SUPERVISOR_MUNICIPAL", { shouldValidate: true })}
                  role="radio"
                  aria-checked={rol === "SUPERVISOR_MUNICIPAL"}
                  tabIndex={0}
                >
                  <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-lg bg-secondary-container flex items-center justify-center text-on-secondary-container">
                      <span className="material-symbols-outlined text-[24px]">policy</span>
                    </div>
                    <div
                      className={`${rol === "SUPERVISOR_MUNICIPAL" ? "flex" : "hidden"} w-6 h-6 rounded-full bg-secondary text-on-secondary items-center justify-center shadow-xs`}
                      id="check-supervisor"
                    >
                      <span className="material-symbols-outlined text-[16px] font-bold">check</span>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-headline-sm text-headline-sm text-primary">
                        Supervisor Municipal
                      </h3>
                      {rol === "SUPERVISOR_MUNICIPAL" && (
                        <span className="px-space-xs py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm">
                          Seleccionado
                        </span>
                      )}
                    </div>
                    <p className="font-body-sm text-body-sm text-on-surface">
                      Monitoreo de red territorial, balance de stock, autorización de traslados
                      inter-farmacéuticos y auditoría.
                    </p>
                  </div>
                  <div className="pt-2 flex items-center gap-1 font-label-sm text-label-sm text-secondary font-semibold">
                    <span className="material-symbols-outlined text-[16px]">shield</span>
                    <span>Gobernanza Territorial MINSAP</span>
                  </div>
                </div>
                {/* <!-- Tarjeta 4: Administrador de Sistema --> */}
                <div
                  className={`group relative cursor-pointer rounded-xl p-space-md ${rol === "ADMINISTRADOR" ? "bg-surface-container-high shadow-md" : "bg-surface-container-low hover:bg-surface-container hover:shadow-md"} transition-all flex flex-col justify-between gap-space-sm`}
                  id="role-card-admin"
                  onClick={() => setValue("rol", "ADMINISTRADOR", { shouldValidate: true })}
                  role="radio"
                  aria-checked={rol === "ADMINISTRADOR"}
                  tabIndex={0}
                >
                  <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-lg bg-surface-container-lowest flex items-center justify-center text-primary group-hover:text-secondary transition-colors">
                      <span className="material-symbols-outlined text-[24px]">manage_accounts</span>
                    </div>
                    <div
                      className={`${rol === "ADMINISTRADOR" ? "flex" : "hidden"} w-6 h-6 rounded-full bg-secondary text-on-secondary items-center justify-center`}
                      id="check-admin"
                    >
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-headline-sm text-headline-sm text-primary mb-1">
                      Administrador
                    </h3>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      Gestión global de identidades, parámetros del Cuadro Básico, auditoría
                      criptográfica y configuración del sistema.
                    </p>
                  </div>
                  <div className="pt-2 flex items-center gap-1 font-label-sm text-label-sm text-outline">
                    <span className="material-symbols-outlined text-[16px]">vpn_key</span>
                    <span>Acceso maestro irrestricto</span>
                  </div>
                </div>
              </div>
            </section>
            {/* <!-- BLOQUE 3: Asignación de Unidad Sanitaria y Jurisdicción --> */}
            <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center gap-space-sm pb-space-xs">
                <div className="w-8 h-8 rounded-lg bg-surface-container-high text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">account_tree</span>
                </div>
                <div>
                  <h2 className="font-headline-sm text-headline-sm text-primary">
                    Asignación de Unidad Sanitaria y Jurisdicción
                  </h2>
                  <p className="font-label-sm text-label-sm text-on-surface-variant">
                    Vincule al funcionario con el nodo físico donde operan sus facultades
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
                {/* <!-- Nivel de Jurisdicción --> */}
                <div className="flex flex-col gap-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold"
                    htmlFor="jurisdictionLevel"
                  >
                    Nivel de Jurisdicción
                  </label>
                  <div className="relative">
                    <select
                      className="w-full bg-surface-container-low text-on-surface px-4 py-3 rounded-lg font-body-sm text-body-sm outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary appearance-none cursor-pointer"
                      id="jurisdictionLevel"
                      value={
                        rol === "PERSONAL_FARMACIA" || rol === "PERSONAL_ALMACEN"
                          ? "unidad"
                          : rol === "SUPERVISOR_MUNICIPAL"
                            ? "municipal"
                            : "nacional"
                      }
                      disabled
                    >
                      <option value="nacional">Nivel 1 - Nacional (Minsap Central)</option>
                      <option value="provincial">Nivel 2 - Dirección Provincial (DPS)</option>
                      <option value="municipal">Nivel 3 - Dirección Municipal (DMS)</option>
                      <option value="unidad">Nivel 4 - Unidad Local / Farmacia</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-outline pointer-events-none text-[20px]">
                      expand_more
                    </span>
                  </div>
                </div>
                {/* <!-- Provincia --> */}
                <div className="flex flex-col gap-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold"
                    htmlFor="provinceSelect"
                  >
                    Provincia
                  </label>
                  <Controller
                    control={control}
                    name="provinciaId"
                    render={({ field }) => (
                      <UiSelect
                        id="provinceSelect"
                        name={field.name}
                        value={field.value || "__none"}
                        onBlur={field.onBlur}
                        onValueChange={(value) => {
                          const siguienteProvincia = value === "__none" ? "" : value;
                          field.onChange(siguienteProvincia);
                          setValue("municipioId", "", { shouldValidate: true });
                        }}
                        options={[
                          { value: "__none", label: "Seleccione una provincia" },
                          ...provincias.map((provincia) => ({
                            value: provincia.id,
                            label: provincia.nombre,
                          })),
                        ]}
                      />
                    )}
                  />
                </div>
                {/* <!-- Municipio --> */}
                <div className="flex flex-col gap-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold"
                    htmlFor="municipalitySelect"
                  >
                    Municipio
                  </label>
                  <Controller
                    control={control}
                    name="municipioId"
                    render={({ field }) => (
                      <UiSelect
                        id="municipalitySelect"
                        name={field.name}
                        value={field.value || "__none"}
                        disabled={!provinciaId}
                        onBlur={field.onBlur}
                        onValueChange={(value) => field.onChange(value === "__none" ? "" : value)}
                        options={[
                          { value: "__none", label: "Seleccione un municipio" },
                          ...municipiosDisponibles.map((municipio) => ({
                            value: municipio.id,
                            label: municipio.nombre,
                          })),
                        ]}
                      />
                    )}
                  />
                  <ErrorText message={erroresFormulario.municipioId?.message} />
                </div>
                {/* <!-- Unidad Asignada --> */}
                <div className="flex flex-col gap-1">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold flex items-center justify-between"
                    htmlFor="assignedUnit"
                  >
                    <span>Unidad Asignada / Base Territorial</span>
                    <span className="font-numeric-data text-secondary text-label-sm">
                      {rolLabel}
                    </span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">
                      domain
                    </span>
                    {rol === "PERSONAL_FARMACIA" ? (
                      <Controller
                        control={control}
                        name="farmaciaId"
                        render={({ field }) => (
                          <UiSelect
                            id="assignedUnit"
                            name={field.name}
                            value={field.value || "__none"}
                            onBlur={field.onBlur}
                            onValueChange={(value) =>
                              field.onChange(value === "__none" ? "" : value)
                            }
                            options={[
                              { value: "__none", label: "Seleccione una farmacia" },
                              ...opciones.farmacias.map((farmacia) => ({
                                value: farmacia.id,
                                label: farmacia.nombre,
                              })),
                            ]}
                          />
                        )}
                      />
                    ) : rol === "PERSONAL_ALMACEN" ? (
                      <Controller
                        control={control}
                        name="almacenId"
                        render={({ field }) => (
                          <UiSelect
                            id="assignedUnit"
                            name={field.name}
                            value={field.value || "__none"}
                            onBlur={field.onBlur}
                            onValueChange={(value) =>
                              field.onChange(value === "__none" ? "" : value)
                            }
                            options={[
                              { value: "__none", label: "Seleccione un almacén" },
                              ...opciones.almacenes.map((almacen) => ({
                                value: almacen.id,
                                label: almacen.nombre,
                              })),
                            ]}
                          />
                        )}
                      />
                    ) : (
                      <input
                        className="w-full bg-surface-container-low text-on-surface pl-11 pr-4 py-3 rounded-lg font-body-sm text-body-sm outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary transition-all"
                        id="assignedUnit"
                        value={rol === "SUPERVISOR_MUNICIPAL" ? nombreMunicipio : "Nacional"}
                        readOnly
                      />
                    )}
                  </div>
                  {rol === "PERSONAL_FARMACIA" && (
                    <ErrorText message={erroresFormulario.farmaciaId?.message} />
                  )}
                  {rol === "PERSONAL_ALMACEN" && (
                    <ErrorText message={erroresFormulario.almacenId?.message} />
                  )}
                </div>
                {/* <!-- Departamento / Puesto Funcional --> */}
                <div className="flex flex-col gap-1 md:col-span-2">
                  <label
                    className="font-label-sm text-label-sm text-on-surface font-semibold"
                    htmlFor="departmentRole"
                  >
                    Dirección
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">
                      work
                    </span>
                    <UiInput
                      className="w-full bg-surface-container-low text-on-surface pl-11 pr-4 py-3 rounded-lg font-body-sm text-body-sm outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary transition-all"
                      id="departmentRole"
                      placeholder="Dirección institucional (opcional)"
                      type="text"
                      {...register("direccion")}
                    />
                  </div>
                  <ErrorText message={erroresFormulario.direccion?.message} />
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Dato de contacto territorial guardado en el perfil
                  </span>
                </div>
              </div>
            </section>
            {/* <!-- BLOQUE 4: Credenciales Temporales de Primer Acceso --> */}
            <section className="bg-surface-container-low rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-space-sm">
                  <div className="w-8 h-8 rounded-lg bg-surface-container-high text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">lock_reset</span>
                  </div>
                  <div>
                    <h2 className="font-headline-sm text-headline-sm text-primary">
                      Credenciales Temporales de Primer Acceso
                    </h2>
                    <p className="font-label-sm text-label-sm text-on-surface-variant">
                      {userId
                        ? "Deja el campo vacío para conservar la contraseña actual"
                        : "Genera una contraseña temporal única para el primer acceso"}
                    </p>
                  </div>
                </div>
                <span className="px-space-xs py-0.5 rounded bg-surface-container-high text-primary font-numeric-data text-label-sm font-semibold">
                  {userId ? "CONTRASEÑA PROTEGIDA" : "CONTRASEÑA TEMPORAL"}
                </span>
              </div>
              <div className="flex flex-col gap-space-sm bg-surface-container-lowest p-space-md rounded-xl">
                <label className="font-label-sm text-label-sm text-on-surface font-semibold">
                  Contraseña Temporal Autogenerada
                </label>
                <div className="flex flex-col sm:flex-row items-center gap-space-xs">
                  <div className="relative w-full">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">
                      key
                    </span>
                    <UiInput
                      className="w-full bg-surface-container-low text-primary font-numeric-data text-body-md font-bold tracking-wider pl-11 pr-24 py-3 rounded-lg outline-none select-all"
                      id="tempPassword"
                      type={mostrarContrasena ? "text" : "password"}
                      autoComplete="new-password"
                      {...register("contrasenaTemporal")}
                    />
                    <button
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-primary transition-colors p-1"
                      id="btn-toggle-eye"
                      onClick={() => setMostrarContrasena((visible) => !visible)}
                      title="Alternar visibilidad"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[20px]" id="eye-icon">
                        {mostrarContrasena ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>
                  <div className="flex items-center gap-space-xs w-full sm:w-auto shrink-0">
                    <button
                      className="flex-1 sm:flex-none px-space-md py-3 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-label-md text-label-md flex items-center justify-center gap-1.5 transition-colors"
                      onClick={() =>
                        setValue("contrasenaTemporal", generarContrasena(), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[18px]">sync</span>
                      <span>Generar Nueva Clave</span>
                    </button>
                    <button
                      className="flex-1 sm:flex-none px-space-md py-3 rounded-lg bg-secondary text-on-secondary font-label-md text-label-md flex items-center justify-center gap-1.5 hover:bg-opacity-90 active:scale-95 transition-all shadow-xs"
                      id="btn-copy-pwd"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(contrasena);
                        } catch {
                          setError("No se pudo copiar la contraseña al portapapeles.");
                        }
                      }}
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[18px]">content_copy</span>
                      <span id="copy-btn-text">Copiar Clave</span>
                    </button>
                  </div>
                </div>
                <span className="font-label-sm text-label-sm text-secondary flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">security</span> Requiere
                  al menos 8 caracteres, una letra y un número.
                </span>
                <ErrorText message={erroresFormulario.contrasenaTemporal?.message} />
              </div>
              {/* <!-- Security and Notification Checkboxes --> */}
              <div className="flex flex-col gap-space-sm pt-space-xs">
                <label className="flex items-start gap-space-sm opacity-70 select-none group">
                  <input
                    className="mt-1 w-4 h-4 rounded text-secondary accent-secondary focus:ring-0 cursor-pointer"
                    id="require-change-checkbox"
                    disabled
                    type="checkbox"
                  />
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md text-on-surface font-semibold group-hover:text-primary transition-colors">
                      Cambio obligatorio de contraseña en primer acceso
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      Esta opción no está disponible en el backend actual y no se aplicará.
                    </span>
                  </div>
                </label>
                <label className="flex items-start gap-space-sm opacity-70 select-none group">
                  <input
                    className="mt-1 w-4 h-4 rounded text-secondary accent-secondary focus:ring-0 cursor-pointer"
                    id="notify-sms-checkbox"
                    disabled
                    type="checkbox"
                  />
                  <div className="flex flex-col">
                    <span className="font-label-md text-label-md text-on-surface font-semibold group-hover:text-primary transition-colors">
                      Enviar credenciales por SMS y correo
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      El envío de notificaciones no está disponible; no se enviarán mensajes.
                    </span>
                  </div>
                </label>
              </div>
            </section>
            {/* <!-- Bottom Form Actions for Ease of Access --> */}
            <div className="flex items-center justify-between pt-space-xs pb-space-lg">
              <Link
                className="font-label-md text-label-md text-on-surface-variant hover:text-primary flex items-center gap-1 transition-colors"
                href="/admin/usuarios"
              >
                <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                <span>Volver al Catálogo de Usuarios</span>
              </Link>
              <div className="flex items-center gap-space-sm">
                <UiButton
                  className="px-space-md py-2.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-label-md text-label-md transition-colors"
                  disabled
                  title="El guardado de borradores aún no está disponible"
                  variant="tonal"
                >
                  Guardar Borrador
                </UiButton>
                <UiButton
                  className="px-space-lg py-2.5 rounded-lg bg-secondary text-on-secondary font-label-md text-label-md shadow-md hover:brightness-110 active:scale-95 transition-all"
                  disabled={guardando}
                  form="user-creation-form"
                  type="submit"
                  loading={guardando}
                  loadingText="Guardando..."
                  leadingIcon="verified"
                >
                  Guardar Usuario
                </UiButton>
              </div>
            </div>
          </div>
          {/* <!-- RIGHT COLUMN: Resumen en Vivo y Panel de Gobernanza (4 cols) --> */}
          <aside className="lg:col-span-4 flex flex-col gap-space-lg sticky top-20">
            {/* <!-- A) Resumen en Vivo de Permisos Asignados (Live Permission Summary) --> */}
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between pb-space-xs border-b border-surface-container">
                <div className="flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-secondary text-[22px]">
                    verified
                  </span>
                  <span className="font-headline-sm text-headline-sm text-primary">
                    Matriz de Acceso
                  </span>
                </div>
                <span
                  className="px-space-xs py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold"
                  id="role-badge"
                >
                  {rolLabel}
                </span>
              </div>
              <div>
                <h3 className="font-label-md text-label-md font-bold text-primary mb-1">
                  Permisos del Rol: {rolLabel}
                </h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant mb-space-sm">
                  {rolDescripcion}
                </p>
                <ul className="flex flex-col gap-2.5" id="permissions-list">
                  <li className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-secondary text-[18px] shrink-0 mt-0.5">
                      check_circle
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface">
                      El alcance se limita a las funciones permitidas para este rol y su asignación.
                    </span>
                  </li>
                </ul>
              </div>
              {/* <!-- Jurisdicción Snapshot Card --> */}
              <div className="bg-surface-container-low p-space-sm rounded-lg flex flex-col gap-1.5">
                <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider">
                  Jurisdicción Territorial Activa
                </span>
                <div className="flex items-center justify-between">
                  <span className="font-label-md text-label-md font-semibold text-primary">
                    {rol === "SUPERVISOR_MUNICIPAL"
                      ? nombreMunicipio
                      : (provinciaNombre ?? "No asignada")}
                  </span>
                  <span className="font-numeric-data text-numeric-data text-secondary font-semibold">
                    Asignación
                  </span>
                </div>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  {provinciaNombre ?? "Sin provincia asignada"}
                </span>
              </div>
            </div>
            {/* <!-- B) Ficha de Cumplimiento Normativo (Ley 149 / MINSAP) --> */}
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center gap-space-xs text-primary">
                <span className="material-symbols-outlined text-[20px]">gavel</span>
                <h3 className="font-headline-sm text-headline-sm">Gobernanza y Marco Normativo</h3>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Este registro queda asentado bajo la{" "}
                <strong className="text-on-surface">Ley 149/2022 de Salud Pública</strong> y la
                directriz ministerial de seguridad para la distribución farmacéutica.
              </p>
              <div className="bg-surface-container-low rounded-lg p-space-sm flex flex-col gap-2">
                <div className="flex items-center justify-between font-label-sm text-label-sm">
                  <span className="text-on-surface-variant">Oficial Emisor:</span>
                  <span className="font-semibold text-primary">Administrador autenticado</span>
                </div>
                <div className="flex items-center justify-between font-label-sm text-label-sm">
                  <span className="text-on-surface-variant">Cargo Auditor:</span>
                  <span className="text-on-surface">Gestión de usuarios</span>
                </div>
                <div className="flex items-center justify-between font-label-sm text-label-sm">
                  <span className="text-on-surface-variant">Huella de Sesión:</span>
                  <span className="font-numeric-data text-numeric-data text-outline">
                    Se genera al guardar
                  </span>
                </div>
                <div className="flex items-center justify-between font-label-sm text-label-sm">
                  <span className="text-on-surface-variant">Timestamp Servidor:</span>
                  <span className="font-numeric-data text-numeric-data text-on-surface">
                    Pendiente
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
                <span className="material-symbols-outlined text-[18px] text-secondary">
                  verified
                </span>
                <span>La operación se registra en la bitácora al guardar.</span>
              </div>
            </div>
            {/* C) Main Action Panel on Sidebar */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col gap-space-sm">
              <button
                className="w-full py-3.5 px-space-md rounded-xl bg-gradient-to-r from-secondary to-[#004f4a] text-on-secondary font-label-md text-label-md font-bold shadow-md hover:shadow-lg hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-center gap-2 text-center"
                disabled={guardando}
                form="user-creation-form"
                type="submit"
              >
                <span className="material-symbols-outlined text-[20px]">send</span>
                <span>{guardando ? "Guardando..." : "Guardar Usuario"}</span>
              </button>
              <button
                className="w-full py-2.5 px-space-md rounded-xl bg-surface-container text-primary hover:bg-surface-container-high font-label-md text-label-md transition-colors flex items-center justify-center gap-2"
                disabled
                title="El guardado de borradores aún no está disponible"
                type="button"
              >
                <span className="material-symbols-outlined text-[18px]">draft</span>
                <span>Guardar como Borrador</span>
              </button>
            </div>
          </aside>
        </form>
      </div>
      {userId && (
        <ConfirmDialog
          open={confirmarEliminacion}
          onOpenChange={setConfirmarEliminacion}
          title={`¿Eliminar a ${usuario?.nombres} ${usuario?.apellidos}?`}
          description="La cuenta se desactivará y no podrá iniciar sesión ni renovar su sesión. Conservaremos sus registros y auditorías para mantener el historial institucional."
          confirmLabel={eliminando ? "Desactivando..." : "Eliminar usuario"}
          confirmText="ELIMINAR"
          onConfirm={eliminarUsuario}
          tone="danger"
          eyebrow="Acción irreversible para el acceso"
        />
      )}
      {/* <script>
  // Simple role data mapping for live matrix updates
  const roleData = {
    farmacia: {
      title: "Farmacia / Dispensador",
      badge: "Farmacia",
      desc: "Dispensación comunitaria, registro diario de ventas normadas, recepción de remesas y alertas locales de stock.",
      permissions: [
        { text: "Registrar venta comunitaria con control de tarjetón.", active: true },
        { text: "Confirmar entrada de remesas enviadas por droguería.", active: true },
        { text: "Reportar roturas, averías o mermas de medicamentos.", active: true },
        { text: "Emitir solicitudes de reposición a la DMS.", active: true },
        { text: "Autorizar o reasignar stock inter-farmacéutico municipal.", active: false },
        { text: "Modificar parámetros del Cuadro Básico Nacional.", active: false }
      ]
    },
    almacen: {
      title: "Almacén / Logística (ENSUME)",
      badge: "Almacén",
      desc: "Recepción en droguerías, entrada de mercancías, generación de manifiestos y despacho territorial.",
      permissions: [
        { text: "Recepción mayorista y registro de lotes de importación/nacionales.", active: true },
        { text: "Generación de manifiestos de transporte refrigerado y seco.", active: true },
        { text: "Control de cuarentena y reportes de laboratorio CECMED.", active: true },
        { text: "Despacho por rutas fijas a farmacias del territorio.", active: true },
        { text: "Consultar historial de entrega por unidad asistencial.", active: true },
        { text: "Modificar parámetros del Cuadro Básico Nacional.", active: false }
      ]
    },
    supervisor: {
      title: "Supervisor Municipal",
      badge: "Supervisor",
      desc: "Monitoreo de red territorial, balance de stock, autorización de traslados inter-farmacéuticos y auditoría.",
      permissions: [
        { text: "Consultar disponibilidad y stock en todas las farmacias del municipio.", active: true },
        { text: "Autorizar o rechazar traslados inter-farmacéuticos normados.", active: true },
        { text: "Recibir alertas prioritarias de quiebre crítico y caducidad de lotes.", active: true },
        { text: "Emitir hojas de ruta y actas de supervisión sanitaria en territorio.", active: true },
        { text: "Ver bitácora de auditoría y movimientos de usuarios municipales.", active: true },
        { text: "Modificar parámetros del Cuadro Básico Nacional (Exclusivo Administrador).", active: false }
      ]
    },
    admin: {
      title: "Administrador de Sistema",
      badge: "Admin Master",
      desc: "Gestión global de identidades, parámetros del Cuadro Básico, auditoría criptográfica y configuración del sistema.",
      permissions: [
        { text: "Creación, suspensión y borrado de identidades institucionales.", active: true },
        { text: "Edición y actualización del Cuadro Básico Nacional (849 renglones).", active: true },
        { text: "Auditoría forense de firmas criptográficas y latencia nacional.", active: true },
        { text: "Configuración de parámetros globales y pasarelas de comunicación.", active: true },
        { text: "Exportación íntegra de base de datos a archivo histórico MINSAP.", active: true },
        { text: "Supervisión de balances territoriales interprovinciales.", active: true }
      ]
    }
  };

  function selectRoleCard(roleKey) {
    const roles = ['farmacia', 'almacen', 'supervisor', 'admin'];
    
    roles.forEach(r => {
      const card = document.getElementById(`role-card-${r}`);
      const check = document.getElementById(`check-${r}`);
      if (card && check) {
        if (r === roleKey) {
          card.classNameList.remove('bg-surface-container-low');
          card.classNameList.add('bg-surface-container-high', 'shadow-md');
          check.classNameList.remove('hidden');
        } else {
          card.classNameList.remove('bg-surface-container-high', 'shadow-md');
          card.classNameList.add('bg-surface-container-low');
          check.classNameList.add('hidden');
        }
      }
    });

    // Update live sidebar matrix
    const data = roleData[roleKey];
    if (data) {
      document.getElementById('role-badge').innerText = data.badge;
      const listEl = document.getElementById('permissions-list');
      listEl.innerHTML = '';

      data.permissions.forEach(item => {
        const li = document.createElement('li');
        li.classNameName = item.active ? 'flex items-start gap-2.5' : 'flex items-start gap-2.5 opacity-60';
        li.innerHTML = `
          <span className="material-symbols-outlined ${item.active ? 'text-secondary' : 'text-outline'} text-[18px] shrink-0 mt-0.5">${item.active ? 'check_circle' : 'block'}</span>
          <span className="font-body-sm text-body-sm ${item.active ? 'text-on-surface' : 'text-on-surface-variant line-through'}">${item.text}</span>
        `;
        listEl.appendChild(li);
      });
    }

    showToast(`Rol actualizado a: ${data.title}`);
  }

  function generateNewPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
    let result = 'Abasto#';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    result += '*2025';
    const pwdInput = document.getElementById('tempPassword');
    pwdInput.value = result;
    showToast('Nueva contraseña segura generada exitosamente.');
  }

  function copyPasswordToClipboard() {
    const pwdInput = document.getElementById('tempPassword');
    navigator.clipboard.writeText(pwdInput.value).then(() => {
      const btnText = document.getElementById('copy-btn-text');
      btnText.innerText = '¡Copiada!';
      setTimeout(() => {
        btnText.innerText = 'Copiar Clave';
      }, 2500);
      showToast('Contraseña temporal copiada al portapapeles');
    }).catch(() => {
      showToast('Error al copiar contraseña');
    });
  }

  function togglePasswordVisibility() {
    const pwdInput = document.getElementById('tempPassword');
    const eyeIcon = document.getElementById('eye-icon');
    if (pwdInput.type === 'text') {
      pwdInput.type = 'password';
      eyeIcon.innerText = 'visibility_off';
    } else {
      pwdInput.type = 'text';
      eyeIcon.innerText = 'visibility';
    }
  }

  function saveAsDraft() {
    showToast('Borrador guardado localmente en nodo La Habana');
  }

  function triggerSubmitFeedback() {
    showToast('Usuario institucional registrado con éxito. Credenciales enviadas.');
  }

  function showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.classNameName = 'px-space-md py-3 rounded-xl bg-primary text-on-primary font-body-sm text-body-sm shadow-xl flex items-center gap-2 transform transition-all duration-300 opacity-0 translate-y-2 pointer-events-auto';
    toast.innerHTML = `
      <span className="material-symbols-outlined text-secondary text-[20px]">check_circle</span>
      <span>${message}</span>
    `;
    container.appendChild(toast);
    
    // Animation in
    requestAnimationFrame(() => {
      toast.classNameList.remove('opacity-0', 'translate-y-2');
    });

    // Animation out
    setTimeout(() => {
      toast.classNameList.add('opacity-0', 'translate-y-2');
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }
</script> */}
    </main>
  );
}
