"use client";

import { conUnidad, nombreDe } from "@/features/pharmacy/stock";
import { useOperation } from "@/features/pharmacy/components/use-operation";
import { api } from "@/lib/api";
import type { TrasladoDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  Field,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  Textarea,
} from "@abasto/ui";
import { useState, type FormEvent } from "react";

const CAMPOS = ["cantidad", "comentario"] as const;

/** El supervisor aprueba, quizá con menos de lo pedido, o rechaza explicando por qué. */
export function ResolveTransferDialog({
  traslado,
  decision,
  onClose,
  onSaved,
}: {
  traslado: TrasladoDto;
  decision: "aprobar" | "rechazar";
  onClose: () => void;
  onSaved: (traslado: TrasladoDto) => void;
}) {
  const aprobar = decision === "aprobar";
  const disponible = traslado.disponibleOrigen ?? 0;
  const [cantidad, setCantidad] = useState(
    String(Math.min(traslado.cantidadSolicitada, Math.max(disponible, 0))),
  );
  const [comentario, setComentario] = useState("");
  const { enviando, error, errores, setErrores, ejecutar } = useOperation(CAMPOS);
  const producto = nombreDe({ nombre: traslado.producto, concentracion: traslado.concentracion });
  const unidades = (valor: number) => conUnidad(valor, traslado.unidadInventario);

  function enviar(event: FormEvent) {
    event.preventDefault();
    if (!aprobar) {
      if (!comentario.trim()) {
        setErrores({ comentario: "Explica por qué se rechaza." });
        return;
      }
      void ejecutar(
        () => api.traslados.rechazar(traslado.id, { comentario: comentario.trim() }),
        onSaved,
      );
      return;
    }
    const autorizada = Number(cantidad);
    const invalida =
      !cantidad.trim() || !(autorizada > 0)
        ? "Escribe una cantidad mayor que cero."
        : autorizada > traslado.cantidadSolicitada
          ? "No se puede autorizar más de lo que se pidió."
          : autorizada > disponible
            ? `${traslado.farmaciaOrigen} solo tiene ${unidades(disponible)}.`
            : undefined;
    if (invalida) {
      setErrores({ cantidad: invalida });
      return;
    }
    void ejecutar(
      () =>
        api.traslados.aprobar(traslado.id, {
          cantidad: autorizada,
          comentario: comentario.trim() || null,
        }),
      onSaved,
    );
  }

  return (
    <Modal open onOpenChange={(abierto) => !abierto && !enviando && onClose()}>
      <ModalContent>
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalHeader icon={aprobar ? "check_circle" : "block"}>
            <ModalTitle>
              {aprobar ? "Aprobar" : "Rechazar"} {traslado.codigo}
            </ModalTitle>
            <ModalDescription>
              {traslado.farmaciaDestino} pide {unidades(traslado.cantidadSolicitada)} de {producto}{" "}
              a {traslado.farmaciaOrigen}, que tiene {unidades(disponible)}.
            </ModalDescription>
          </ModalHeader>
          <ModalBody className="flex flex-col gap-space-md">
            {error && (
              <Alert
                tone="error"
                title={aprobar ? "No se aprobó" : "No se rechazó"}
                description={error}
              />
            )}
            <p className="rounded-xl bg-surface-container-low p-space-md font-body-sm text-body-sm text-on-surface-variant">
              Motivo: {traslado.motivo}
            </p>
            {aprobar && (
              <Field
                label="Cantidad que autorizas"
                hint="Se descuenta en el acto de la farmacia de origen, primero lo que vence antes."
                error={errores.cantidad}
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={cantidad}
                  onChange={(event) => {
                    setCantidad(event.target.value);
                    setErrores({});
                  }}
                />
              </Field>
            )}
            <Field
              label={aprobar ? "Comentario" : "Motivo del rechazo"}
              required={!aprobar}
              hint={aprobar ? "Opcional. Lo verá la farmacia que lo pidió." : undefined}
              error={errores.comentario}
            >
              <Textarea
                rows={2}
                maxLength={500}
                value={comentario}
                onChange={(event) => setComentario(event.target.value)}
              />
            </Field>
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="tonal" onClick={onClose} disabled={enviando}>
              Volver
            </Button>
            <Button type="submit" variant={aprobar ? "primary" : "danger"} loading={enviando}>
              {aprobar ? "Aprobar traslado" : "Rechazar solicitud"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
