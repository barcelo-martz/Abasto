"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { ETIQUETA_FORMA, ETIQUETA_TIPO, ETIQUETA_UNIDAD, ETIQUETA_VIA } from "@/lib/catalog";
import {
  aGuardarProductoRequest,
  esApiError,
  productoFormSchema,
  type OpcionesCatalogo,
  type ProductoAdminDto,
  type ProductoFormValues,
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
  Textarea,
} from "@abasto/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { mensajeDeError } from "../lib";
import { ActiveIngredientsField, PRINCIPIO_VACIO } from "./active-ingredients-field";
import { FormSection } from "./form-section";
import { ProductStatusDialog } from "./product-status-dialog";

const opcionesDe = (etiquetas: Record<string, string>) =>
  Object.entries(etiquetas).map(([value, label]) => ({ value, label }));

const aFormulario = (producto: ProductoAdminDto | null): ProductoFormValues => ({
  codigo: producto?.codigo ?? "",
  nombre: producto?.nombre ?? "",
  nombreComercial: producto?.nombreComercial ?? "",
  tipo: producto?.tipo ?? "MEDICAMENTO",
  categoria: producto?.categoria ?? "",
  formaFarmaceutica: producto?.formaFarmaceutica ?? "",
  viaAdministracion: producto?.viaAdministracion ?? "",
  concentracion: producto?.concentracion ?? "",
  presentacion: producto?.presentacion ?? "",
  unidadInventario: producto?.unidadInventario ?? "UNIDAD",
  requiereReceta: producto?.requiereReceta ?? false,
  principiosActivos: producto?.principiosActivos.map((principio) => ({
    nombre: principio.nombre,
    cantidad: principio.cantidad === null ? "" : String(principio.cantidad).replace(".", ","),
    unidad: principio.unidad ?? "",
  })) ?? [PRINCIPIO_VACIO],
  paraQueSirve: producto?.guia?.paraQueSirve ?? "",
  descripcion: producto?.guia?.descripcion ?? "",
  advertencias: producto?.guia?.advertencias ?? "",
  conservacion: producto?.guia?.conservacion ?? "",
  fuente: producto?.guia?.fuente ?? "",
});

export function ProductFormPage({ productId }: { productId?: string }) {
  const router = useRouter();
  const {
    control,
    register,
    reset,
    setError: setFormError,
    handleSubmit,
    formState: { errors: errores },
  } = useForm<ProductoFormValues>({
    resolver: zodResolver(productoFormSchema),
    defaultValues: aFormulario(null),
  });
  const [opciones, setOpciones] = useState<OpcionesCatalogo | null>(null);
  const [producto, setProducto] = useState<ProductoAdminDto | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tipo = useWatch({ control, name: "tipo" });
  const esMedicamento = tipo === "MEDICAMENTO";

  useEffect(() => {
    let cancelado = false;
    Promise.all([
      api.admin.opcionesCatalogo(),
      productId ? api.admin.obtenerProducto(productId) : Promise.resolve(null),
    ])
      .then(([opcionesCargadas, productoCargado]) => {
        if (cancelado) return;
        setOpciones(opcionesCargadas);
        setProducto(productoCargado);
        reset(aFormulario(productoCargado));
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [productId, reset]);

  async function guardar(datos: ProductoFormValues) {
    setError(null);
    setGuardando(true);
    try {
      const request = aGuardarProductoRequest(datos);
      if (productId) await api.admin.actualizarProducto(productId, request);
      else await api.admin.crearProducto(request);
      router.push(RUTAS.catalogo);
    } catch (e) {
      setError(mensajeDeError(e));
      if (esApiError(e))
        for (const [campo, [message]] of Object.entries(e.erroresPorCampo))
          if (campo in datos)
            setFormError(campo as keyof ProductoFormValues, { message }, { shouldFocus: true });
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado() {
    if (!producto) return;
    setError(null);
    try {
      setProducto(await api.admin.cambiarEstadoProducto(producto.id, !producto.activo));
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  if (cargando) {
    return (
      <div className="flex justify-center py-space-3xl">
        <Spinner size="lg" label="Cargando datos del producto" />
      </div>
    );
  }

  if (!opciones || (productId && !producto)) {
    return (
      <Alert
        tone="error"
        title="No se pudo abrir el formulario"
        description={error ?? "Producto no encontrado."}
        actions={
          <Button asChild variant="tonal" size="sm">
            <Link href={RUTAS.catalogo}>Volver al catálogo</Link>
          </Button>
        }
      />
    );
  }

  const titulo = producto?.nombre ?? "Añadir producto";
  const inventariado = (producto?.inventarios ?? 0) > 0;

  return (
    <div className="flex flex-col gap-space-lg">
      <Breadcrumbs
        items={[{ label: "Catálogo", href: RUTAS.catalogo }, { label: titulo }]}
        linkComponent={Link}
      />
      <PageHeader
        title={titulo}
        description={
          producto
            ? "Los cambios se ven enseguida en la búsqueda y en los inventarios."
            : "En cuanto lo guardes se podrá buscar y las farmacias podrán inventariarlo."
        }
        actions={
          producto && (
            <Button
              variant="tonal"
              leadingIcon={producto.activo ? "visibility_off" : "visibility"}
              onClick={() => setConfirmando(true)}
            >
              {producto.activo ? "Desactivar" : "Reactivar"}
            </Button>
          )
        }
      />
      {producto && !producto.activo && (
        <Alert
          tone="warning"
          title="Este producto está desactivado"
          description="No aparece en la búsqueda pública ni se puede añadir a un inventario."
        />
      )}

      <form
        noValidate
        onSubmit={handleSubmit(guardar)}
        className="divide-y divide-outline-variant/40 rounded-2xl bg-surface-container-lowest p-space-lg shadow-card md:p-space-xl"
      >
        <FormSection title="Identificación" description="Cómo se reconoce y se busca el producto.">
          <div className="grid gap-space-md sm:grid-cols-2">
            <Field
              label="Tipo"
              required
              error={errores.tipo?.message}
              hint={inventariado ? "No se puede cambiar: ya está en inventarios." : undefined}
              className="sm:col-span-2"
            >
              <Controller
                control={control}
                name="tipo"
                render={({ field }) => (
                  <SegmentedControl
                    aria-label="Tipo de producto"
                    value={field.value}
                    onValueChange={field.onChange}
                    items={Object.entries(ETIQUETA_TIPO).map(([value, label]) => ({
                      value,
                      label,
                      disabled: inventariado,
                    }))}
                  />
                )}
              />
            </Field>
            <Field
              label={esMedicamento ? "Nombre genérico" : "Nombre"}
              required
              error={errores.nombre?.message}
            >
              <Input {...register("nombre")} placeholder="Ej. Paracetamol" autoComplete="off" />
            </Field>
            <Field label="Nombre comercial" error={errores.nombreComercial?.message}>
              <Input {...register("nombreComercial")} autoComplete="off" />
            </Field>
            <Field label="Código" required error={errores.codigo?.message}>
              <Input
                {...register("codigo")}
                placeholder={esMedicamento ? "Ej. MED-0010" : "Ej. INS-0004"}
                autoComplete="off"
              />
            </Field>
            <Field
              label="Categoría"
              required
              error={errores.categoria?.message}
              hint="Elige una existente o escribe una nueva."
            >
              <Input {...register("categoria")} list="categorias" autoComplete="off" />
            </Field>
            <datalist id="categorias">
              {opciones.categorias
                .filter((categoria) => !categoria.tipo || categoria.tipo === tipo)
                .map((categoria) => (
                  <option key={categoria.nombre} value={categoria.nombre} />
                ))}
            </datalist>
          </div>
        </FormSection>

        {esMedicamento && (
          <FormSection
            title="Composición"
            description="El principio activo permite encontrarlo y relacionarlo con sus alternativas."
          >
            <div className="flex flex-col gap-space-lg">
              <ActiveIngredientsField
                control={control}
                register={register}
                errores={errores.principiosActivos}
                sugerencias={opciones.principiosActivos}
              />
              <div className="grid gap-space-md sm:grid-cols-2">
                <Field
                  label="Forma farmacéutica"
                  required
                  error={errores.formaFarmaceutica?.message}
                >
                  <Controller
                    control={control}
                    name="formaFarmaceutica"
                    render={({ field }) => (
                      <Select
                        value={field.value || undefined}
                        onValueChange={field.onChange}
                        onBlur={field.onBlur}
                        placeholder="Selecciona una forma"
                        options={opcionesDe(ETIQUETA_FORMA)}
                      />
                    )}
                  />
                </Field>
                <Field label="Vía de administración" error={errores.viaAdministracion?.message}>
                  <Controller
                    control={control}
                    name="viaAdministracion"
                    render={({ field }) => (
                      <Select
                        value={field.value || undefined}
                        onValueChange={field.onChange}
                        onBlur={field.onBlur}
                        placeholder="Selecciona una vía"
                        options={opcionesDe(ETIQUETA_VIA)}
                      />
                    )}
                  />
                </Field>
              </div>
              <Controller
                control={control}
                name="requiereReceta"
                render={({ field }) => (
                  <Switch
                    label="Requiere receta"
                    description="Se avisa en la búsqueda y en la ficha."
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </div>
          </FormSection>
        )}

        <FormSection title="Presentación" description="Cómo viene y cómo lo cuentan las farmacias.">
          <div className="grid gap-space-md sm:grid-cols-2">
            <Field label="Presentación" required error={errores.presentacion?.message}>
              <Input {...register("presentacion")} placeholder="Ej. Blíster de 10 tabletas" />
            </Field>
            <Field
              label={esMedicamento ? "Concentración" : "Medida"}
              error={errores.concentracion?.message}
            >
              <Input
                {...register("concentracion")}
                placeholder={esMedicamento ? "Ej. 500 mg" : "Ej. 5 ml"}
              />
            </Field>
            <Field
              label="Unidad de inventario"
              required
              error={errores.unidadInventario?.message}
              hint={
                inventariado
                  ? "No se puede cambiar: ya está en inventarios."
                  : "Con existencias registradas ya no se podrá cambiar."
              }
            >
              <Controller
                control={control}
                name="unidadInventario"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={inventariado}
                    options={opcionesDe(ETIQUETA_UNIDAD)}
                  />
                )}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Ficha para la población"
          description="Información general y opcional. No incluyas dosis: las indica el personal de salud."
        >
          <div className="flex flex-col gap-space-md">
            <Field label="Para qué sirve" error={errores.paraQueSirve?.message}>
              <Textarea {...register("paraQueSirve")} rows={3} />
            </Field>
            <Field label="Descripción" error={errores.descripcion?.message}>
              <Textarea {...register("descripcion")} rows={3} />
            </Field>
            <Field label="Advertencias" error={errores.advertencias?.message}>
              <Textarea {...register("advertencias")} rows={3} />
            </Field>
            <Field label="Conservación" error={errores.conservacion?.message}>
              <Textarea {...register("conservacion")} rows={2} />
            </Field>
            <Field
              label="Fuente"
              error={errores.fuente?.message}
              hint="De dónde sale la información."
            >
              <Input
                {...register("fuente")}
                placeholder="Ej. Formulario Nacional de Medicamentos"
              />
            </Field>
          </div>
        </FormSection>

        <div className="flex flex-col gap-space-md pt-space-lg">
          {error && <Alert tone="error" title="No se pudo guardar" description={error} />}
          <div className="flex flex-col-reverse justify-end gap-space-sm sm:flex-row">
            <Button asChild variant="tonal" size="lg">
              <Link href={RUTAS.catalogo}>Cancelar</Link>
            </Button>
            <Button type="submit" size="lg" loading={guardando} loadingText="Guardando…">
              {producto ? "Guardar cambios" : "Añadir al catálogo"}
            </Button>
          </div>
        </div>
      </form>

      <ProductStatusDialog
        producto={producto}
        open={confirmando}
        onOpenChange={setConfirmando}
        onConfirm={cambiarEstado}
      />
    </div>
  );
}
