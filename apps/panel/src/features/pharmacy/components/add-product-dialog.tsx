"use client";

import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { UnidadGestion, ProductoResumenDto, RenglonInventarioDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  Combobox,
  Field,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "@abasto/ui";
import { useEffect, useState, type FormEvent } from "react";
import { nombreDe } from "../stock";
import { aPeticion, ENTRADA_VACIA, EntryFields, validarEntrada } from "./entry-fields";
import { useOperation } from "./use-operation";

const CAMPOS = [
  "productoId",
  "cantidad",
  "codigoLote",
  "fechaVencimiento",
  "precioUnitario",
  "montoTotal",
  "ubicacion",
] as const;

interface Props {
  unidad: UnidadGestion;
  inventario: RenglonInventarioDto[];
  onClose: () => void;
  onSaved: (renglon: RenglonInventarioDto) => void;
}

/** Da de alta en el inventario un producto del catálogo con su primer lote. */
export function AddProductDialog({ unidad, inventario, onClose, onSaved }: Props) {
  const [idCliente] = useState(() => crypto.randomUUID());
  const [consulta, setConsulta] = useState("");
  const [encontrados, setEncontrados] = useState<ProductoResumenDto[]>([]);
  const [aproximada, setAproximada] = useState(false);
  const [buscando, setBuscando] = useState(true);
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null);
  const [producto, setProducto] = useState<ProductoResumenDto | null>(null);
  const [entrada, setEntrada] = useState(ENTRADA_VACIA);
  const [ubicacion, setUbicacion] = useState("");
  const { enviando, error, errores, setErrores, ejecutar } = useOperation(CAMPOS);

  useEffect(() => {
    if (producto) return;
    const control = new AbortController();
    const espera = setTimeout(() => {
      api.catalogo
        .buscarProductos(
          { consulta: consulta.trim(), tamanoPagina: 50 },
          { signal: control.signal },
        )
        .then(({ items, aproximada }) => {
          setEncontrados(items);
          setAproximada(aproximada);
          setErrorBusqueda(null);
          setBuscando(false);
        })
        .catch((e: unknown) => {
          if (control.signal.aborted) return;
          setErrorBusqueda(mensajeDeError(e));
          setBuscando(false);
        });
    }, 250);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [consulta, producto]);

  const valor = unidad.tipo === "almacen" ? "monto" : "precio";
  const yaEstan = new Set(inventario.map(({ productoId }) => productoId));
  const opciones = encontrados.filter(({ id }) => !yaEstan.has(id));

  function enviar(event: FormEvent) {
    event.preventDefault();
    if (!producto) {
      setErrores({ productoId: "Elige un producto de la lista." });
      return;
    }
    const invalidos = validarEntrada(entrada, { tipo: producto.tipo, valor });
    if (Object.values(invalidos).some(Boolean)) {
      setErrores(invalidos);
      return;
    }
    void ejecutar(
      () =>
        api.existencias.registrarMovimiento(unidad, {
          idCliente,
          productoId: producto.id,
          tipo: "CARGA_INICIAL",
          ...aPeticion(entrada),
          ubicacion: ubicacion.trim() || null,
        }),
      onSaved,
    );
  }

  return (
    <Modal open onOpenChange={(abierto) => !abierto && !enviando && onClose()}>
      <ModalContent size="lg">
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalHeader icon="add_box">
            <ModalTitle>Añadir medicamento</ModalTitle>
            <ModalDescription>
              Elige un producto del catálogo y registra el primer lote que tienes.
            </ModalDescription>
          </ModalHeader>
          <ModalBody className="flex min-h-96 flex-col gap-space-md">
            {error && <Alert tone="error" title="No se añadió el producto" description={error} />}
            {errorBusqueda && (
              <Alert tone="error" title="No se pudo buscar" description={errorBusqueda} />
            )}
            <Field
              label="Producto"
              required
              hint={
                aproximada
                  ? "Nada coincide exactamente: son nombres parecidos. Comprueba el que elijas."
                  : undefined
              }
              error={errores.productoId}
            >
              <Combobox
                value={producto?.id ?? null}
                inputValue={consulta}
                onInputValueChange={(valor) => {
                  setConsulta(valor);
                  setProducto(null);
                  setBuscando(true);
                }}
                onValueChange={(id) => {
                  const elegido = encontrados.find((opcion) => opcion.id === id);
                  if (!elegido) return;
                  setProducto(elegido);
                  setConsulta(nombreDe(elegido));
                }}
                options={opciones.map((opcion) => ({
                  value: opcion.id,
                  label: nombreDe(opcion),
                  description: [opcion.codigo, opcion.presentacion].filter(Boolean).join(" · "),
                  icon: "medication",
                }))}
                filterOptions={false}
                loading={buscando}
                placeholder="Nombre o código"
                emptyText="No hay productos que coincidan o ya están en tu inventario"
              />
            </Field>
            {producto && (
              <>
                <EntryFields
                  datos={entrada}
                  onChange={setEntrada}
                  errores={errores}
                  tipo={producto.tipo}
                  valor={valor}
                />
                <Field
                  label="Ubicación"
                  hint="Por ejemplo: Estante B-04, casilla 12"
                  error={errores.ubicacion}
                >
                  <Input
                    maxLength={120}
                    value={ubicacion}
                    onChange={(event) => setUbicacion(event.target.value)}
                  />
                </Field>
              </>
            )}
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="tonal" onClick={onClose} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="submit" loading={enviando} disabled={!producto}>
              Añadir al inventario
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
