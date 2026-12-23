"use client";

import { PageHero } from "@/components/layout/page-hero";
import { RUTAS } from "@/config/routes";
import { anadirALista, MAXIMO_LISTA, useListaEnCurso } from "@/features/medicine-list";
import { api } from "@/lib/api";
import { mensajeDeErrorWeb } from "@/lib/formato";
import type { LecturaRecetaDto } from "@abasto/contracts";
import { Alert, Button, FileDropzone, Icon, Spinner } from "@abasto/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { prepararImagen } from "../prepare-image";
import { elegido, PrescriptionItems, type Renglon } from "./prescription-items";

type Fase = "elegir" | "leyendo" | "revisar";

const CONSEJOS = [
  { icono: "light_mode", texto: "Con buena luz, sin sombras ni reflejos." },
  { icono: "crop_free", texto: "La receta entera, plana y de frente." },
  { icono: "text_fields", texto: "La letra de imprenta se lee mejor que la manuscrita." },
];

const aRenglones = (lectura: LecturaRecetaDto): Renglon[] =>
  lectura.medicamentos.map((m) => ({
    clave: crypto.randomUUID(),
    linea: m.linea,
    confianza: m.confianza,
    opciones: m.opciones,
    elegidoId: m.opciones[0]!.id,
  }));

/** Leer una receta por foto (HU-6). La foto se lee y se descarta; la persona revisa la lista. */
export function PrescriptionPage() {
  const router = useRouter();
  const lista = useListaEnCurso();
  const camara = useRef<HTMLInputElement>(null);
  const [fase, setFase] = useState<Fase>("elegir");
  const [foto, setFoto] = useState<string | null>(null);
  const [lectura, setLectura] = useState<LecturaRecetaDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renglones, setRenglones] = useState<Renglon[]>([]);

  // La vista previa vive solo en esta pestaña: se libera al cambiarla o al salir
  useEffect(() => () => void (foto && URL.revokeObjectURL(foto)), [foto]);

  async function leer(archivo: File) {
    setError(null);
    setLectura(null);
    setRenglones([]);
    setFase("leyendo");
    try {
      const imagen = await prepararImagen(archivo);
      setFoto(URL.createObjectURL(imagen));
      const resultado = await api.recetas.leer(imagen, "receta.jpg");
      setLectura(resultado);
      setRenglones(aRenglones(resultado));
    } catch (e) {
      setError(e instanceof Error && !("status" in e) ? e.message : mensajeDeErrorWeb(e));
    } finally {
      setFase("revisar");
    }
  }

  function empezar() {
    setFase("elegir");
    setFoto(null);
    setLectura(null);
    setError(null);
    setRenglones([]);
  }

  function escribirAMano() {
    empezar();
    setFase("revisar");
  }

  const yaEnLista = new Set(lista.medicamentos.map((m) => m.id));
  const nuevos = renglones.filter((r) => !yaEnLista.has(elegido(r).id));
  const caben = Math.max(0, MAXIMO_LISTA - lista.medicamentos.length);

  function buscarDisponibilidad() {
    for (const renglon of renglones) {
      const producto = elegido(renglon);
      anadirALista({
        id: producto.id,
        nombre: producto.nombre,
        concentracion: producto.concentracion,
      });
    }
    router.push(RUTAS.lista);
  }

  return (
    <main className="w-full flex-1 bg-surface">
      <PageHero
        crumbs={[{ label: "Leer receta" }]}
        title="Convierte la foto de tu receta en una lista"
        description="Reconocemos los medicamentos, tú corriges lo que haga falta y te decimos qué farmacias los tienen."
      />

      <div className="mx-auto flex w-full max-w-360 flex-col gap-space-lg px-margin-mobile py-space-lg md:px-margin lg:px-margin-desktop">
        {fase === "elegir" && (
          <div className="grid items-start gap-space-lg lg:grid-cols-12">
            <div className="flex flex-col gap-space-sm lg:col-span-8">
              <input
                ref={camara}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => {
                  const archivo = e.target.files?.[0];
                  e.target.value = "";
                  if (archivo) void leer(archivo);
                }}
              />
              <FileDropzone
                accept="image/*"
                maxSize={20}
                multiple={false}
                title="Arrastra aquí la foto de tu receta"
                description="o elígela desde tu teléfono o tu equipo"
                browseLabel="Elegir foto"
                footnote="JPG, PNG o WebP. Tu foto se lee y se descarta: no la guardamos."
                extraActions={
                  <Button
                    variant="tonal"
                    size="sm"
                    leadingIcon="photo_camera"
                    onClick={() => camara.current?.click()}
                  >
                    Tomar foto
                  </Button>
                }
                onFiles={([archivo]) => archivo && void leer(archivo)}
                onReject={([rechazo]) => rechazo && setError(rechazo.message)}
              />
              {error && <Alert tone="error" title={error} onDismiss={() => setError(null)} />}
              <button
                type="button"
                onClick={escribirAMano}
                className="cursor-pointer self-start font-label-lg text-label-lg font-semibold text-secondary underline-offset-4 hover:underline"
              >
                Prefiero escribir los medicamentos
              </button>
            </div>

            <aside className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card lg:col-span-4">
              <h2 className="font-headline-sm text-headline-sm text-primary">Para leerla mejor</h2>
              <ul className="flex flex-col gap-space-sm">
                {CONSEJOS.map((c) => (
                  <li
                    key={c.icono}
                    className="flex items-start gap-space-sm font-body-md text-body-md text-on-surface"
                  >
                    <Icon name={c.icono} size={22} className="shrink-0 text-secondary" />
                    {c.texto}
                  </li>
                ))}
              </ul>
              <div className="flex items-start gap-space-sm rounded-xl bg-secondary-container/40 p-space-md font-body-sm text-body-sm text-on-surface">
                <Icon name="shield_lock" size={20} className="shrink-0 text-secondary" />
                <p>
                  No guardamos tu foto ni lo que leemos en ella. Tú decides qué medicamentos buscar.{" "}
                  <Link
                    href={`${RUTAS.privacidad}#recetas`}
                    className="font-semibold text-secondary underline"
                  >
                    Privacidad
                  </Link>
                </p>
              </div>
            </aside>
          </div>
        )}

        {fase === "leyendo" && (
          <div
            role="status"
            className="flex flex-col items-center justify-center gap-space-md rounded-2xl bg-surface-container-lowest p-space-2xl text-center shadow-card"
          >
            <Spinner />
            <p className="font-headline-sm text-headline-sm text-primary">Leyendo tu receta…</p>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Puede tardar unos segundos.
            </p>
          </div>
        )}

        {fase === "revisar" && (
          <div className="grid items-start gap-space-lg lg:grid-cols-12">
            {foto && (
              <aside className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-md shadow-card lg:sticky lg:top-24 lg:col-span-5">
                <h2 className="font-label-lg text-label-lg font-semibold text-on-surface-variant">
                  Tu receta
                </h2>
                {/* eslint-disable-next-line @next/next/no-img-element -- es una vista local, no se sirve */}
                <img
                  src={foto}
                  alt="Foto de la receta que subiste"
                  className="max-h-[32rem] w-full rounded-xl bg-surface-container object-contain"
                />
                <p className="flex items-center gap-space-xs font-body-sm text-body-sm text-on-surface-variant">
                  <Icon name="shield_lock" size={16} className="text-secondary" />
                  Solo la ves tú, en este dispositivo. No se guardó.
                </p>
                {lectura && (
                  <details className="group rounded-xl bg-surface-container-low p-space-sm">
                    <summary className="cursor-pointer font-label-md text-label-md text-on-surface">
                      Ver el texto que leímos
                    </summary>
                    <pre className="mt-space-xs max-h-64 overflow-auto whitespace-pre-wrap font-body-sm text-body-sm text-on-surface-variant">
                      {lectura.textoLeido}
                    </pre>
                  </details>
                )}
              </aside>
            )}

            <section
              aria-labelledby="titulo-revision"
              className={`flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card ${foto ? "lg:col-span-7" : "lg:col-span-8 lg:col-start-3"}`}
            >
              <div>
                <h2 id="titulo-revision" className="font-headline-md text-headline-md text-primary">
                  {lectura ? "Revisa los medicamentos" : "Tus medicamentos"}
                </h2>
                <p className="font-body-md text-body-md text-on-surface-variant">
                  {lectura
                    ? "Comprueba cada uno con tu receta: cambia la presentación, quita lo que sobre y añade lo que falte."
                    : "Búscalos por su nombre o principio activo, tal como aparecen en la receta."}
                </p>
              </div>

              {error && (
                <Alert
                  tone="error"
                  title="La lectura no funcionó"
                  description={
                    /a mano/.test(error) ? error : `${error} También puedes escribirlos aquí abajo.`
                  }
                />
              )}
              {lectura?.proveedor === "SIMULADO" && (
                <Alert
                  tone="warning"
                  title="Lector de demostración"
                  description="Este resultado es un ejemplo fijo: no viene de tu foto."
                />
              )}
              {lectura && lectura.medicamentos.length === 0 && (
                <Alert
                  tone="info"
                  title="No reconocimos medicamentos en la foto"
                  description="Puede que no estén en el catálogo o que la letra no se distinga. Escríbelos aquí abajo."
                />
              )}

              <PrescriptionItems renglones={renglones} onChange={setRenglones} />

              <div className="flex flex-col gap-space-sm border-t border-outline-variant/40 pt-space-md">
                <Button
                  size="lg"
                  disabled={renglones.length === 0 || (nuevos.length > 0 && caben === 0)}
                  leadingIcon="storefront"
                  onClick={buscarDisponibilidad}
                >
                  Ver qué farmacias los tienen
                </Button>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {lista.medicamentos.length === 0
                    ? `Se guardan en Mi lista para comparar farmacias (hasta ${MAXIMO_LISTA}).`
                    : nuevos.length > caben
                      ? `Tu lista ya tiene ${lista.medicamentos.length}: solo caben ${caben} más.`
                      : `Se añaden a Mi lista, que ya tiene ${lista.medicamentos.length}.`}
                </p>
                <Button variant="tonal" leadingIcon="add_photo_alternate" onClick={empezar}>
                  Leer otra receta
                </Button>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
