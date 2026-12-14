"use client";

import { api } from "@/lib/api";
import {
  esApiError,
  unidadFormSchema,
  type AlmacenAdminDto,
  type EstadoUnidad,
  type MunicipioDto,
  type ProvinciaDto,
  type UnidadFormValues,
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
  Switch,
} from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { mensajeDeError } from "../lib";
import {
  aFormularioUnidad,
  ETIQUETA_ESTADO_UNIDAD,
  UNIDADES,
  type TipoUnidad,
  type UnidadAdmin,
} from "../units";
import { FormSection } from "./form-section";
import { LocationField } from "./location-field";
import { ScheduleField } from "./schedule-field";

const SIN_ALMACEN = "ninguno";
const aOpciones = (lista: { id: string; nombre: string }[]) =>
  lista.map(({ id, nombre }) => ({ value: id, label: nombre }));

export function UnitFormPage({ tipo, unitId }: { tipo: TipoUnidad; unitId?: string }) {
  const textos = UNIDADES[tipo];
  const router = useRouter();
  const {
    control,
    register,
    reset,
    setError: setFormError,
    setValue,
    handleSubmit,
    formState: { errors: errores },
  } = useForm<UnidadFormValues>({
    resolver: zodResolver(unidadFormSchema),
    defaultValues: aFormularioUnidad(null),
  });
  const [unidad, setUnidad] = useState<UnidadAdmin | null>(null);
  const [provincias, setProvincias] = useState<ProvinciaDto[]>([]);
  const [municipios, setMunicipios] = useState<MunicipioDto[]>([]);
  const [almacenes, setAlmacenes] = useState<AlmacenAdminDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const provinciaId = useWatch({ control, name: "provinciaId" });

  useEffect(() => {
    let cancelado = false;
    Promise.all([
      api.territorio.provincias(),
      tipo === "FARMACIA" ? api.admin.listarAlmacenes() : Promise.resolve([]),
      unitId ? UNIDADES[tipo].obtener(unitId) : Promise.resolve(null),
    ])
      .then(([provinciasCargadas, almacenesCargados, unidadCargada]) => {
        if (cancelado) return;
        setProvincias(provinciasCargadas);
        setAlmacenes(almacenesCargados);
        setUnidad(unidadCargada);
        const valores = aFormularioUnidad(unidadCargada);
        const unica = provinciasCargadas.length === 1 ? provinciasCargadas[0] : undefined;
        reset({ ...valores, provinciaId: valores.provinciaId || (unica?.id ?? "") });
      })
      .catch((e: unknown) => {
        if (!cancelado) setErrorCarga(mensajeDeError(e));
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [tipo, unitId, reset]);

  useEffect(() => {
    if (!provinciaId) return;
    let cancelado = false;
    api.territorio
      .municipios(provinciaId)
      .then((data) => {
        if (!cancelado) setMunicipios(data);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [provinciaId]);

  async function guardar(datos: UnidadFormValues) {
    setError(null);
    setGuardando(true);
    try {
      await textos.guardar(datos, unitId);
      router.push(textos.ruta);
    } catch (e) {
      setError(mensajeDeError(e));
      if (esApiError(e))
        for (const [campo, [message]] of Object.entries(e.erroresPorCampo))
          if (campo in datos)
            setFormError(campo as keyof UnidadFormValues, { message }, { shouldFocus: true });
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <div className="flex justify-center py-space-3xl">
        <Spinner size="lg" label="Cargando los datos" />
      </div>
    );
  }

  if (errorCarga) {
    return (
      <Alert
        tone="error"
        title="No se pudo abrir el formulario"
        description={errorCarga}
        actions={
          <Button asChild variant="tonal" size="sm">
            <Link href={textos.ruta}>Volver a la lista</Link>
          </Button>
        }
      />
    );
  }

  const titulo = unidad?.nombre ?? textos.crear;
  const almacenActual = unidad && "almacenId" in unidad ? unidad.almacenId : null;

  return (
    <div className="flex flex-col gap-space-lg">
      <Breadcrumbs
        items={[{ label: textos.plural, href: textos.ruta }, { label: titulo }]}
        linkComponent={Link}
      />
      <PageHeader title={titulo} description={textos.descripcion} />

      <form
        noValidate
        onSubmit={handleSubmit(guardar)}
        className="divide-y divide-outline-variant/40 rounded-2xl bg-surface-container-lowest p-space-lg shadow-card md:p-space-xl"
      >
        <FormSection
          title="Datos generales"
          description="Cómo se identifica y su teléfono de contacto."
        >
          <div className="grid gap-space-md sm:grid-cols-2">
            <Field
              label="Nombre"
              required
              error={errores.nombre?.message}
              className="sm:col-span-2"
            >
              <Input {...register("nombre")} autoComplete="off" />
            </Field>
            <Field label="Código" required error={errores.codigo?.message}>
              <Input {...register("codigo")} placeholder={textos.codigo} autoComplete="off" />
            </Field>
            <Field label="Teléfono" error={errores.telefono?.message}>
              <Input {...register("telefono")} type="tel" placeholder="+53 7 555 5555" />
            </Field>
          </div>
        </FormSection>

        <FormSection title="Estado" description={textos.ayudaEstado}>
          <Field error={errores.estado?.message}>
            <Controller
              control={control}
              name="estado"
              render={({ field }) => (
                <SegmentedControl
                  aria-label="Estado"
                  value={field.value}
                  onValueChange={field.onChange}
                  className="flex-col sm:flex-row"
                  items={(Object.keys(ETIQUETA_ESTADO_UNIDAD) as EstadoUnidad[]).map((estado) => ({
                    value: estado,
                    label: ETIQUETA_ESTADO_UNIDAD[estado],
                  }))}
                />
              )}
            />
          </Field>
        </FormSection>

        <FormSection
          title="Ubicación"
          description={
            tipo === "FARMACIA"
              ? "Con ella la población calcula qué farmacia le queda más cerca."
              : "Dónde está el almacén y a qué municipio pertenece."
          }
        >
          <div className="flex flex-col gap-space-md">
            <div className="grid gap-space-md sm:grid-cols-2">
              <Field label="Provincia" required>
                <Controller
                  control={control}
                  name="provinciaId"
                  render={({ field }) => (
                    <Select
                      value={field.value || undefined}
                      onValueChange={(valor) => {
                        field.onChange(valor);
                        setValue("municipioId", "");
                      }}
                      onBlur={field.onBlur}
                      placeholder="Selecciona una provincia"
                      options={aOpciones(provincias)}
                    />
                  )}
                />
              </Field>
              <Field label="Municipio" required error={errores.municipioId?.message}>
                <Controller
                  control={control}
                  name="municipioId"
                  render={({ field }) => (
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      disabled={!provinciaId}
                      placeholder="Selecciona un municipio"
                      options={aOpciones(
                        municipios.filter((municipio) => municipio.provinciaId === provinciaId),
                      )}
                    />
                  )}
                />
              </Field>
              <Field
                label="Dirección"
                required
                error={errores.direccion?.message}
                className="sm:col-span-2"
              >
                <Input {...register("direccion")} placeholder="Calle, número y entrecalles" />
              </Field>
            </div>
            <LocationField
              control={control}
              register={register}
              setValue={setValue}
              errores={errores}
            />
          </div>
        </FormSection>

        {tipo === "FARMACIA" && (
          <>
            <FormSection
              title="Funcionamiento"
              description="Quién la administra y de dónde recibe los medicamentos."
            >
              <div className="flex flex-col gap-space-lg">
                <div className="grid gap-space-md sm:grid-cols-2">
                  <Field label="Propiedad" required error={errores.tipoPropiedad?.message}>
                    <Controller
                      control={control}
                      name="tipoPropiedad"
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          onBlur={field.onBlur}
                          options={[
                            { value: "ESTATAL", label: "Estatal" },
                            { value: "PRIVADA", label: "Privada" },
                          ]}
                        />
                      )}
                    />
                  </Field>
                  <Field label="Almacén que la abastece" error={errores.almacenId?.message}>
                    <Controller
                      control={control}
                      name="almacenId"
                      render={({ field }) => (
                        <Select
                          value={field.value || SIN_ALMACEN}
                          onValueChange={(valor) =>
                            field.onChange(valor === SIN_ALMACEN ? "" : valor)
                          }
                          onBlur={field.onBlur}
                          options={[
                            { value: SIN_ALMACEN, label: "Sin asignar" },
                            ...aOpciones(
                              almacenes.filter(
                                ({ id, estado }) => estado !== "INACTIVA" || id === almacenActual,
                              ),
                            ),
                          ]}
                        />
                      )}
                    />
                  </Field>
                </div>
                <Controller
                  control={control}
                  name="tieneConexionFija"
                  render={({ field }) => (
                    <Switch
                      label="Tiene conexión fija"
                      description="Acceso estable a internet en el local."
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
              </div>
            </FormSection>

            <FormSection
              title="Horario"
              description="Es el que ve la población. Si cierra de madrugada, escribe esa hora de cierre."
            >
              <ScheduleField control={control} register={register} errores={errores.horarios} />
            </FormSection>
          </>
        )}

        <div className="flex flex-col gap-space-md pt-space-lg">
          {error && <Alert tone="error" title="No se pudo guardar" description={error} />}
          <div className="flex flex-col-reverse justify-end gap-space-sm sm:flex-row">
            <Button asChild variant="tonal" size="lg">
              <Link href={textos.ruta}>Cancelar</Link>
            </Button>
            <Button type="submit" size="lg" loading={guardando} loadingText="Guardando…">
              {unidad ? "Guardar cambios" : textos.crear}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
