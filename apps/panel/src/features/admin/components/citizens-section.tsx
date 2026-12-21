"use client";

import { textoMomento } from "@/features/pharmacy/stock";
import { useOperation } from "@/features/pharmacy/components/use-operation";
import { api } from "@/lib/api";
import type { CiudadanoAdminDto, EstadoUsuario, PaginaCiudadanosDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  Pagination,
  Select,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableError,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableToolbar,
  Textarea,
} from "@abasto/ui";
import { useEffect, useState, type FormEvent } from "react";
import { mensajeDeError, nombreCompleto } from "../lib";
import { UserStatus } from "./user-status";

const TODOS = "todos";
const POR_PAGINA = 20;
const FILTROS: { value: EstadoUsuario | typeof TODOS; label: string }[] = [
  { value: TODOS, label: "Todos los estados" },
  { value: "ACTIVO", label: "Activas" },
  { value: "PENDIENTE_VERIFICACION", label: "Sin verificar el correo" },
  { value: "BLOQUEADO", label: "Bloqueadas" },
  { value: "INACTIVO", label: "Desactivadas" },
];

type Accion = { ciudadano: CiudadanoAdminDto; estado: "ACTIVO" | "BLOQUEADO" | "INACTIVO" };

const TEXTO_ACCION = {
  BLOQUEADO: {
    titulo: "Bloquear la cuenta",
    explicacion:
      "No podrá iniciar sesión hasta que la desbloquees. Se cierran sus sesiones abiertas.",
    boton: "Bloquear",
  },
  INACTIVO: {
    titulo: "Desactivar la cuenta",
    explicacion:
      "La cuenta deja de funcionar y se cierran sus sesiones. Úsalo si la persona lo pide o si la cuenta no debe seguir en uso.",
    boton: "Desactivar",
  },
  ACTIVO: {
    titulo: "Reactivar la cuenta",
    explicacion: "Podrá volver a iniciar sesión con su contraseña de siempre.",
    boton: "Reactivar",
  },
} as const;

/**
 * Cuentas de ciudadanos. El administrador las bloquea, desbloquea o desactiva; sus datos personales solo los
 * cambia la propia persona.
 */
export function CitizensSection() {
  const [consulta, setConsulta] = useState("");
  const [consultaEnviada, setConsultaEnviada] = useState("");
  const [estado, setEstado] = useState<EstadoUsuario | typeof TODOS>(TODOS);
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<PaginaCiudadanosDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Espera a que se deje de escribir para no consultar con cada letra
  useEffect(() => {
    const espera = setTimeout(() => {
      setConsultaEnviada(consulta.trim());
      setPagina(1);
    }, 300);
    return () => clearTimeout(espera);
  }, [consulta]);

  useEffect(() => {
    let cancelado = false;
    api.admin
      .ciudadanos({
        consulta: consultaEnviada || undefined,
        estado: estado === TODOS ? undefined : estado,
        pagina,
        tamanoPagina: POR_PAGINA,
      })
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
  }, [consultaEnviada, estado, pagina, intento]);

  return (
    <>
      {aviso && <Alert tone="success" title={aviso} onDismiss={() => setAviso(null)} />}
      <TableCard>
        <TableToolbar
          search={
            <Input
              type="search"
              aria-label="Buscar un ciudadano"
              placeholder="Nombre, apellidos o correo"
              leadingIcon="search"
              value={consulta}
              onChange={(event) => setConsulta(event.target.value)}
            />
          }
          filters={
            <>
              <label htmlFor="filtro-ciudadanos" className="sr-only">
                Estado
              </label>
              <Select
                id="filtro-ciudadanos"
                className="w-64"
                value={estado}
                onValueChange={(valor) => {
                  setEstado(valor as EstadoUsuario | typeof TODOS);
                  setPagina(1);
                }}
                options={FILTROS}
              />
            </>
          }
        />
        {error ? (
          <TableError
            title="No se pudieron cargar las cuentas"
            description={error}
            onRetry={() => setIntento((n) => n + 1)}
          />
        ) : !datos ? (
          <TableSkeleton rows={6} />
        ) : datos.items.length === 0 ? (
          <EmptyState
            illustration="search"
            title={
              consultaEnviada || estado !== TODOS ? "Nada coincide" : "Todavía no hay ciudadanos"
            }
            description={
              consultaEnviada || estado !== TODOS
                ? "Prueba con otro nombre o quita el filtro."
                : "Aparecerán cuando alguien cree su cuenta en el portal."
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ciudadano</TableHead>
                <TableHead>Municipio</TableHead>
                <TableHead>Registro</TableHead>
                <TableHead>Último acceso</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {datos.items.map((ciudadano) => (
                <TableRow key={ciudadano.id}>
                  <TableCell>
                    <p className="font-label-md text-label-md text-primary">
                      {nombreCompleto(ciudadano)}
                    </p>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      {ciudadano.correo}
                      {ciudadano.telefono && ` · ${ciudadano.telefono}`}
                    </p>
                  </TableCell>
                  <TableCell>{ciudadano.municipio ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {textoMomento(ciudadano.registradoEn)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {ciudadano.ultimoAccesoEn ? textoMomento(ciudadano.ultimoAccesoEn) : "Nunca"}
                  </TableCell>
                  <TableCell>
                    <UserStatus estado={ciudadano.estado} />
                  </TableCell>
                  <TableCell>
                    <Acciones ciudadano={ciudadano} onAccion={setAccion} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {datos && datos.total > 0 && !error && (
          <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/40 p-space-md sm:flex-row">
            <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
              {datos.total} {datos.total === 1 ? "cuenta" : "cuentas"}
            </span>
            {datos.totalPaginas > 1 && (
              <Pagination page={pagina} pageCount={datos.totalPaginas} onPageChange={setPagina} />
            )}
          </div>
        )}
      </TableCard>
      {accion && (
        <CitizenStatusDialog
          accion={accion}
          onClose={() => setAccion(null)}
          onSaved={(actualizado) => {
            setDatos(
              (actual) =>
                actual && {
                  ...actual,
                  items: actual.items.map((c) => (c.id === actualizado.id ? actualizado : c)),
                },
            );
            setAccion(null);
            setAviso(
              `${nombreCompleto(actualizado)}: cuenta ${
                actualizado.estado === "BLOQUEADO"
                  ? "bloqueada"
                  : actualizado.estado === "INACTIVO"
                    ? "desactivada"
                    : "activa de nuevo"
              }.`,
            );
          }}
        />
      )}
    </>
  );
}

function Acciones({
  ciudadano,
  onAccion,
}: {
  ciudadano: CiudadanoAdminDto;
  onAccion: (accion: Accion) => void;
}) {
  const boton = (estado: Accion["estado"], texto: string, variant: "tonal" | "ghost") => (
    <Button
      variant={variant}
      size="sm"
      onClick={() => onAccion({ ciudadano, estado })}
      aria-label={`${texto} la cuenta de ${nombreCompleto(ciudadano)}`}
    >
      {texto}
    </Button>
  );
  return (
    <div className="flex flex-wrap justify-end gap-space-xs">
      {ciudadano.estado === "ACTIVO" && boton("BLOQUEADO", "Bloquear", "tonal")}
      {ciudadano.estado === "BLOQUEADO" && boton("ACTIVO", "Desbloquear", "tonal")}
      {ciudadano.estado === "INACTIVO" && boton("ACTIVO", "Reactivar", "tonal")}
      {ciudadano.estado !== "INACTIVO" && boton("INACTIVO", "Desactivar", "ghost")}
    </div>
  );
}

const CAMPOS = ["motivo"] as const;

function CitizenStatusDialog({
  accion: { ciudadano, estado },
  onClose,
  onSaved,
}: {
  accion: Accion;
  onClose: () => void;
  onSaved: (ciudadano: CiudadanoAdminDto) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const { enviando, error, errores, setErrores, ejecutar } = useOperation(CAMPOS);
  const texto =
    estado === "ACTIVO" && ciudadano.estado === "BLOQUEADO"
      ? { ...TEXTO_ACCION.ACTIVO, titulo: "Desbloquear la cuenta", boton: "Desbloquear" }
      : TEXTO_ACCION[estado];
  const pideMotivo = estado !== "ACTIVO";

  function enviar(event: FormEvent) {
    event.preventDefault();
    if (pideMotivo && !motivo.trim()) {
      setErrores({ motivo: "Explica el motivo: queda registrado." });
      return;
    }
    void ejecutar(
      () =>
        api.admin.cambiarEstadoCiudadano(ciudadano.id, { estado, motivo: motivo.trim() || null }),
      onSaved,
    );
  }

  return (
    <Modal open onOpenChange={(abierto) => !abierto && !enviando && onClose()}>
      <ModalContent>
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalHeader icon={estado === "ACTIVO" ? "lock_open" : "block"}>
            <ModalTitle>{texto.titulo}</ModalTitle>
            <ModalDescription>
              {nombreCompleto(ciudadano)} · {ciudadano.correo}
            </ModalDescription>
          </ModalHeader>
          <ModalBody className="flex flex-col gap-space-md">
            {error && <Alert tone="error" title="No se guardó" description={error} />}
            <p className="font-body-md text-body-md text-on-surface-variant">{texto.explicacion}</p>
            {pideMotivo && (
              <Field label="Motivo" required hint="Queda en la auditoría." error={errores.motivo}>
                <Textarea
                  rows={2}
                  maxLength={300}
                  value={motivo}
                  onChange={(event) => {
                    setMotivo(event.target.value);
                    setErrores({});
                  }}
                />
              </Field>
            )}
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="tonal" onClick={onClose} disabled={enviando}>
              Volver
            </Button>
            <Button
              type="submit"
              variant={estado === "ACTIVO" ? "primary" : "danger"}
              loading={enviando}
            >
              {texto.boton}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
