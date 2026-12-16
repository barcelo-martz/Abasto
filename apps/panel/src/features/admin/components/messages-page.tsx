"use client";

import { numero, textoMomento } from "@/features/pharmacy/stock";
import { useOperation } from "@/features/pharmacy/components/use-operation";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type {
  EstadoMensajeContacto,
  MensajeContactoDto,
  PaginaMensajesContactoDto,
} from "@abasto/contracts";
import {
  Alert,
  Button,
  cn,
  EmptyState,
  Field,
  Icon,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  PageHeader,
  Pagination,
  Select,
  TableCard,
  TableError,
  TableSkeleton,
  TableToolbar,
  Textarea,
} from "@abasto/ui";
import { useEffect, useState, type FormEvent } from "react";
import { contarMensajesNuevos } from "../messages-store";
import { StatusChip, type TonoEstado } from "./status-chip";

const TODOS = "todos";
const POR_PAGINA = 20;
const ESTADO: Record<EstadoMensajeContacto, { texto: string; tono: TonoEstado }> = {
  NUEVO: { texto: "Nuevo", tono: "aviso" },
  LEIDO: { texto: "Leído", tono: "neutro" },
  RESPONDIDO: { texto: "Respondido", tono: "activo" },
  ARCHIVADO: { texto: "Archivado", tono: "neutro" },
};
const FILTROS: { value: EstadoMensajeContacto | typeof TODOS; label: string }[] = [
  { value: TODOS, label: "Todos los mensajes" },
  { value: "NUEVO", label: "Nuevos" },
  { value: "LEIDO", label: "Leídos sin responder" },
  { value: "RESPONDIDO", label: "Respondidos" },
  { value: "ARCHIVADO", label: "Archivados" },
];

/** Enlace para responder por el medio que dejó la persona. */
const enlaceDe = (contacto: string) =>
  contacto.includes("@") ? `mailto:${contacto}` : `tel:${contacto.replace(/[^\d+]/g, "")}`;

/** Bandeja de «Contáctenos», del mensaje más reciente al más antiguo. */
export function MessagesPage() {
  const [estado, setEstado] = useState<EstadoMensajeContacto | typeof TODOS>(TODOS);
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<PaginaMensajesContactoDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [abierto, setAbierto] = useState<MensajeContactoDto | null>(null);

  useEffect(() => {
    let cancelado = false;
    api.admin
      .mensajes({ estado: estado === TODOS ? undefined : estado, pagina, tamanoPagina: POR_PAGINA })
      .then((respuesta) => {
        if (cancelado) return;
        setDatos(respuesta);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [estado, pagina, intento]);

  function actualizar(mensaje: MensajeContactoDto) {
    setDatos(
      (actual) =>
        actual && {
          ...actual,
          items: actual.items.map((m) => (m.id === mensaje.id ? mensaje : m)),
        },
    );
    void contarMensajesNuevos();
  }

  async function abrir(mensaje: MensajeContactoDto) {
    setAbierto(mensaje);
    if (mensaje.estado !== "NUEVO") return;
    try {
      const leido = await api.admin.cambiarEstadoMensaje(mensaje.id, { estado: "LEIDO" });
      actualizar(leido);
      setAbierto((actual) => (actual?.id === leido.id ? leido : actual));
    } catch {
      // Se puede leer aunque no se haya podido marcar: seguirá como nuevo
    }
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Mensajes"
        description="Lo que escribe la población desde «Contáctenos». Primero, lo más reciente."
      />
      <TableCard>
        <TableToolbar
          filters={
            <>
              <label htmlFor="filtro-mensajes" className="sr-only">
                Estado
              </label>
              <Select
                id="filtro-mensajes"
                className="w-64"
                value={estado}
                onValueChange={(valor) => {
                  setEstado(valor as EstadoMensajeContacto | typeof TODOS);
                  setPagina(1);
                }}
                options={FILTROS}
              />
            </>
          }
        />
        {error ? (
          <TableError
            title="No se pudieron cargar los mensajes"
            description={error}
            onRetry={() => setIntento((n) => n + 1)}
          />
        ) : !datos ? (
          <TableSkeleton rows={6} />
        ) : datos.items.length === 0 ? (
          <EmptyState
            illustration="ledger"
            title={estado === TODOS ? "Todavía no hay mensajes" : "No hay mensajes en ese estado"}
            description="Aparecerán aquí cuando alguien escriba desde «Contáctenos» en el portal."
          />
        ) : (
          <ul className="divide-y divide-outline-variant/40">
            {datos.items.map((mensaje) => (
              <li key={mensaje.id}>
                <button
                  type="button"
                  onClick={() => void abrir(mensaje)}
                  className="flex w-full cursor-pointer flex-col gap-1 p-space-md text-left transition-colors hover:bg-surface-container-low sm:flex-row sm:items-start sm:gap-space-md"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-space-sm gap-y-1">
                      <span
                        className={cn(
                          "font-label-md text-label-md text-primary",
                          mensaje.estado === "NUEVO" && "font-bold",
                        )}
                      >
                        {mensaje.asunto}
                      </span>
                      <StatusChip tono={ESTADO[mensaje.estado].tono}>
                        {ESTADO[mensaje.estado].texto}
                      </StatusChip>
                    </span>
                    <span className="block font-body-sm text-body-sm text-on-surface">
                      {mensaje.nombre} · {mensaje.contacto}
                    </span>
                    <span className="line-clamp-2 font-body-sm text-body-sm text-on-surface-variant">
                      {mensaje.mensaje}
                    </span>
                  </span>
                  <span className="shrink-0 font-body-sm text-body-sm text-on-surface-variant">
                    {textoMomento(mensaje.recibidoEn)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {datos && datos.total > 0 && !error && (
          <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/40 p-space-md sm:flex-row">
            <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
              {numero(datos.total)} {datos.total === 1 ? "mensaje" : "mensajes"}
            </span>
            {datos.totalPaginas > 1 && (
              <Pagination page={pagina} pageCount={datos.totalPaginas} onPageChange={setPagina} />
            )}
          </div>
        )}
      </TableCard>
      {abierto && (
        <MessageDialog
          mensaje={abierto}
          onClose={() => setAbierto(null)}
          onSaved={(mensaje) => {
            actualizar(mensaje);
            setAbierto(null);
          }}
        />
      )}
    </div>
  );
}

const CAMPOS = ["respuesta"] as const;

function MessageDialog({
  mensaje,
  onClose,
  onSaved,
}: {
  mensaje: MensajeContactoDto;
  onClose: () => void;
  onSaved: (mensaje: MensajeContactoDto) => void;
}) {
  const [respondiendo, setRespondiendo] = useState(false);
  const [respuesta, setRespuesta] = useState("");
  const { enviando, error, errores, setErrores, ejecutar } = useOperation(CAMPOS);

  function responder(event: FormEvent) {
    event.preventDefault();
    if (!respuesta.trim()) {
      setErrores({ respuesta: "Anota cómo se respondió." });
      return;
    }
    void ejecutar(
      () =>
        api.admin.cambiarEstadoMensaje(mensaje.id, {
          estado: "RESPONDIDO",
          respuesta: respuesta.trim(),
        }),
      onSaved,
    );
  }

  return (
    <Modal open onOpenChange={(abrir) => !abrir && !enviando && onClose()}>
      <ModalContent size="lg">
        <form onSubmit={responder} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalHeader icon="mail">
            <ModalTitle>{mensaje.asunto}</ModalTitle>
            <ModalDescription>
              {mensaje.nombre} · {textoMomento(mensaje.recibidoEn)}
              {mensaje.registrado && " · Tiene cuenta en Abasto"}
            </ModalDescription>
          </ModalHeader>
          <ModalBody className="flex flex-col gap-space-md">
            {error && <Alert tone="error" title="No se guardó" description={error} />}
            <p className="whitespace-pre-line rounded-xl bg-surface-container-low p-space-md font-body-md text-body-md text-on-surface">
              {mensaje.mensaje}
            </p>
            <a
              href={enlaceDe(mensaje.contacto)}
              className="inline-flex items-center gap-space-xs self-start font-label-md text-label-md text-secondary underline-offset-4 hover:underline"
            >
              <Icon name={mensaje.contacto.includes("@") ? "mail" : "call"} size={18} />
              Responder a {mensaje.contacto}
            </a>
            {mensaje.respuesta && (
              <div className="rounded-xl border border-outline-variant/60 p-space-md font-body-sm text-body-sm text-on-surface-variant">
                <p className="font-label-md text-label-md text-on-surface">
                  Respondido por {mensaje.respondidoPor}
                  {mensaje.respondidoEn && ` · ${textoMomento(mensaje.respondidoEn)}`}
                </p>
                <p className="mt-1 whitespace-pre-line">{mensaje.respuesta}</p>
              </div>
            )}
            {respondiendo && (
              <Field
                label="Cómo se respondió"
                required
                hint="Queda anotado para el resto del equipo. No se envía a la persona."
                error={errores.respuesta}
              >
                <Textarea
                  rows={3}
                  maxLength={2000}
                  autoFocus
                  value={respuesta}
                  onChange={(event) => {
                    setRespuesta(event.target.value);
                    setErrores({});
                  }}
                />
              </Field>
            )}
          </ModalBody>
          <ModalFooter>
            {mensaje.estado !== "ARCHIVADO" && !respondiendo && (
              <Button
                type="button"
                variant="ghost"
                leadingIcon="archive"
                disabled={enviando}
                onClick={() =>
                  void ejecutar(
                    () => api.admin.cambiarEstadoMensaje(mensaje.id, { estado: "ARCHIVADO" }),
                    onSaved,
                  )
                }
              >
                Archivar
              </Button>
            )}
            <Button type="button" variant="tonal" onClick={onClose} disabled={enviando}>
              Cerrar
            </Button>
            {mensaje.estado !== "RESPONDIDO" &&
              (respondiendo ? (
                <Button type="submit" loading={enviando}>
                  Guardar respuesta
                </Button>
              ) : (
                <Button type="button" onClick={() => setRespondiendo(true)}>
                  Marcar como respondido
                </Button>
              ))}
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
