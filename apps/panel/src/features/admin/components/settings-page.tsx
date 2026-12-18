"use client";

import { textoMomento } from "@/features/pharmacy/stock";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import { ApiError, type ParametroDto } from "@abasto/contracts";
import { Alert, Button, Field, Input, PageHeader, Skeleton } from "@abasto/ui";
import { useEffect, useState, type FormEvent } from "react";

/** Texto escrito en cada campo, por clave. */
type Borrador = Record<string, string>;

const aBorrador = (parametros: ParametroDto[]): Borrador =>
  Object.fromEntries(parametros.map(({ clave, valor }) => [clave, String(valor)]));

/** Parámetros que el administrador ajusta sin cambiar el código. */
export function SettingsPage() {
  const [parametros, setParametros] = useState<ParametroDto[] | null>(null);
  const [borrador, setBorrador] = useState<Borrador>({});
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string | undefined>>({});
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    api.admin
      .parametros()
      .then((lista) => {
        if (cancelado) return;
        setParametros(lista);
        setBorrador(aBorrador(lista));
        setErrorCarga(null);
      })
      .catch((e: unknown) => {
        if (!cancelado) setErrorCarga(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [intento]);

  const cambios = (parametros ?? []).filter(
    ({ clave, valor }) => (borrador[clave] ?? "").trim() !== String(valor),
  );
  const grupos = [...new Set((parametros ?? []).map(({ grupo }) => grupo))];

  function escribir(clave: string, texto: string) {
    setBorrador((actual) => ({ ...actual, [clave]: texto }));
    setErrores((actuales) => ({ ...actuales, [clave]: undefined }));
    setAviso(null);
  }

  async function guardar(event: FormEvent) {
    event.preventDefault();
    const invalidos: Record<string, string> = {};
    const valores: Record<string, number> = {};
    for (const p of cambios) {
      const texto = borrador[p.clave]!.trim();
      const valor = Number(texto);
      if (!texto || !Number.isInteger(valor) || valor < p.minimo || valor > p.maximo)
        invalidos[p.clave] = `Escribe un número entero entre ${p.minimo} y ${p.maximo}.`;
      else valores[p.clave] = valor;
    }
    if (Object.keys(invalidos).length > 0) {
      setErrores(invalidos);
      return;
    }

    setEnviando(true);
    setError(null);
    // El error de un intento anterior puede ser de otro campo, como el que compara los dos plazos
    setErrores({});
    try {
      const guardados = await api.admin.guardarParametros({ valores });
      setParametros(guardados);
      setBorrador(aBorrador(guardados));
      setAviso(
        cambios.length === 1
          ? "Parámetro guardado. Ya se aplica en el panel y en el portal."
          : `${cambios.length} parámetros guardados. Ya se aplican en el panel y en el portal.`,
      );
    } catch (e) {
      const porCampo = e instanceof ApiError ? e.erroresPorCampo : {};
      const conocidos = Object.entries(porCampo).filter(([campo]) => campo in borrador);
      if (conocidos.length > 0)
        setErrores(Object.fromEntries(conocidos.map(([campo, textos]) => [campo, textos[0]])));
      else setError(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void guardar(event)}
      noValidate
      className="flex flex-col gap-space-lg"
    >
      <PageHeader
        title="Parámetros"
        description="Ajustes que cambian cómo se comporta el sistema. Se aplican en cuanto los guardas."
        actions={
          <Button
            type="submit"
            leadingIcon="save"
            loading={enviando}
            disabled={cambios.length === 0}
          >
            {cambios.length > 1 ? `Guardar ${cambios.length} cambios` : "Guardar cambios"}
          </Button>
        }
      />
      {aviso && <Alert tone="success" title={aviso} onDismiss={() => setAviso(null)} />}
      {error && <Alert tone="error" title="No se guardaron los cambios" description={error} />}
      {errorCarga && (
        <Alert
          tone="error"
          title="No se pudieron cargar los parámetros"
          description={errorCarga}
          actions={
            <Button variant="tonal" size="sm" onClick={() => setIntento((n) => n + 1)}>
              Reintentar
            </Button>
          }
        />
      )}
      {!parametros && !errorCarga && <Skeleton className="h-96 w-full rounded-2xl" />}
      {grupos.map((grupo) => (
        <section
          key={grupo}
          aria-labelledby={`grupo-${grupo}`}
          className="rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
        >
          <h2 id={`grupo-${grupo}`} className="font-headline-md text-headline-md text-primary">
            {grupo}
          </h2>
          <div className="mt-space-md grid gap-space-lg md:grid-cols-2">
            {parametros!
              .filter((p) => p.grupo === grupo)
              .map((p) => {
                const texto = borrador[p.clave] ?? "";
                const esDefecto = texto.trim() === String(p.porDefecto);
                return (
                  <div key={p.clave} className="flex flex-col gap-space-xs">
                    <Field
                      label={`${p.etiqueta} (${p.unidad})`}
                      hint={p.ayuda}
                      error={errores[p.clave]}
                    >
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={p.minimo}
                        max={p.maximo}
                        step={1}
                        value={texto}
                        onChange={(event) => escribir(p.clave, event.target.value)}
                      />
                    </Field>
                    <p className="flex flex-wrap items-center gap-x-space-sm font-body-sm text-body-sm text-on-surface-variant">
                      <span>
                        Entre {p.minimo} y {p.maximo}. Por defecto, {p.porDefecto}.
                      </span>
                      {!esDefecto && (
                        <button
                          type="button"
                          onClick={() => escribir(p.clave, String(p.porDefecto))}
                          className="cursor-pointer font-label-sm text-label-sm text-secondary underline-offset-4 hover:underline"
                        >
                          Volver al valor por defecto
                        </button>
                      )}
                    </p>
                    {p.actualizadoPor && p.actualizadoEn && (
                      <p className="font-body-sm text-body-sm text-on-surface-variant">
                        Cambiado por {p.actualizadoPor} el {textoMomento(p.actualizadoEn)}
                      </p>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      ))}
    </form>
  );
}
