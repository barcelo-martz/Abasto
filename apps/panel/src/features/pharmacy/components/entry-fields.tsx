import type { TipoProducto } from "@abasto/contracts";
import { CodeInput, Field, Input } from "@abasto/ui";
import { hoyEnCuba } from "../stock";

export interface DatosEntrada {
  codigoLote: string;
  fechaVencimiento: string;
  cantidad: string;
  precioUnitario: string;
  montoTotal: string;
}

/** La farmacia anota el precio de cada unidad; el almacén, lo que costó la entrada completa. */
export type ValorEntrada = "precio" | "precio-opcional" | "monto";

export const ENTRADA_VACIA: DatosEntrada = {
  codigoLote: "",
  fechaVencimiento: "",
  cantidad: "",
  precioUnitario: "",
  montoTotal: "",
};

export function validarCantidad(cantidad: string) {
  return Number(cantidad) > 0 ? undefined : "Escribe una cantidad mayor que cero.";
}

export function validarEntrada(
  datos: DatosEntrada,
  opciones: { tipo: TipoProducto; valor: ValorEntrada; loteConocido?: boolean },
): Record<string, string | undefined> {
  return {
    cantidad: validarCantidad(datos.cantidad),
    codigoLote: datos.codigoLote.trim() ? undefined : "Escribe el número de lote.",
    fechaVencimiento:
      opciones.tipo === "MEDICAMENTO" && !opciones.loteConocido && !datos.fechaVencimiento
        ? "Indica la fecha de vencimiento del lote."
        : undefined,
    precioUnitario:
      opciones.valor === "precio" && !datos.precioUnitario
        ? "Escribe el precio del producto."
        : undefined,
    montoTotal:
      opciones.valor === "monto" && !datos.montoTotal
        ? "Escribe el monto total de la entrada."
        : undefined,
  };
}

/** Campos de una entrada en el formato que espera la API. */
export const aPeticion = (datos: DatosEntrada) => ({
  cantidad: Number(datos.cantidad),
  codigoLote: datos.codigoLote.trim(),
  fechaVencimiento: datos.fechaVencimiento || null,
  precioUnitario: datos.precioUnitario === "" ? null : Number(datos.precioUnitario),
  montoTotal: datos.montoTotal === "" ? null : Number(datos.montoTotal),
});

export function EntryFields({
  datos,
  onChange,
  errores,
  tipo,
  valor,
}: {
  datos: DatosEntrada;
  onChange: (datos: DatosEntrada) => void;
  errores: Record<string, string | undefined>;
  tipo: TipoProducto;
  valor: ValorEntrada;
}) {
  const campo = (nombre: keyof DatosEntrada) => ({
    value: datos[nombre],
    onChange: (event: { target: { value: string } }) =>
      onChange({ ...datos, [nombre]: event.target.value }),
  });
  return (
    <div className="grid gap-space-md sm:grid-cols-2">
      <Field label="Número de lote" required error={errores.codigoLote}>
        <CodeInput maxLength={50} autoComplete="off" {...campo("codigoLote")} />
      </Field>
      <Field
        label="Vencimiento"
        required={tipo === "MEDICAMENTO"}
        hint={tipo === "MEDICAMENTO" ? undefined : "Déjalo vacío si no caduca."}
        error={errores.fechaVencimiento}
      >
        <Input type="date" min={hoyEnCuba()} {...campo("fechaVencimiento")} />
      </Field>
      <Field label="Cantidad" required error={errores.cantidad}>
        <Input type="number" inputMode="decimal" min={0} step="any" {...campo("cantidad")} />
      </Field>
      {valor === "monto" ? (
        <Field
          label="Monto total"
          required
          hint="Lo que costó toda la entrada, en pesos cubanos."
          error={errores.montoTotal}
        >
          <Input type="number" inputMode="decimal" min={0} step="any" {...campo("montoTotal")} />
        </Field>
      ) : (
        <Field
          label="Precio por unidad"
          required={valor === "precio"}
          hint={valor === "precio" ? "En pesos cubanos." : "Solo si cambió."}
          error={errores.precioUnitario}
        >
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            {...campo("precioUnitario")}
          />
        </Field>
      )}
    </div>
  );
}
