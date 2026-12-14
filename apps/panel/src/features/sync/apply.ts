import type {
  EstadoDisponibilidad,
  LoteDto,
  RegistrarMovimientoRequest,
  RenglonInventarioDto,
} from "@abasto/contracts";
import { hoyEnCuba, MOVIMIENTO } from "@/features/pharmacy/stock";
import type { Cambio, Operacion } from "./types";

/**
 * Un lote que entró sin conexión aún no tiene identificador del servidor: se nombra por su código,
 * que no se repite dentro de un producto, y se traduce al enviar.
 */
const LOTE_LOCAL = "local:";
const idLocal = (codigo: string) => LOTE_LOCAL + codigo;
const buscarLote = (lotes: LoteDto[], id: string | null | undefined) =>
  lotes.find((lote) => lote.id === id || idLocal(lote.codigo) === id);

const redondear = (valor: number) => Math.round(valor * 100) / 100;

/** Inventario como quedará cuando el servidor aplique el cambio. */
export function aplicar(
  inventario: RenglonInventarioDto[],
  { cambio, registradaEn }: Pick<Operacion, "cambio" | "registradaEn">,
): RenglonInventarioDto[] {
  switch (cambio.tipo) {
    case "movimiento":
      return inventario.map((renglon) =>
        renglon.productoId === cambio.datos.productoId
          ? mover(renglon, cambio.datos, registradaEn)
          : renglon,
      );
    case "conteo": {
      const contados = new Map(
        cambio.datos.renglones.map(({ inventarioId, lotes }) => [inventarioId, lotes]),
      );
      return inventario.map((renglon) => {
        const lotes = contados.get(renglon.id);
        if (!lotes) return renglon;
        const cantidades = new Map(
          lotes.map(({ loteId, cantidad }) => [buscarLote(renglon.lotes, loteId)?.id, cantidad]),
        );
        return recalcular(
          renglon,
          renglon.lotes.map((lote) => ({
            ...lote,
            cantidad: cantidades.get(lote.id) ?? lote.cantidad,
          })),
          registradaEn,
        );
      });
    }
    case "ubicacion":
      return inventario.map((renglon) =>
        renglon.id === cambio.inventarioId ? { ...renglon, ubicacion: cambio.ubicacion } : renglon,
      );
  }
}

function mover(renglon: RenglonInventarioDto, datos: RegistrarMovimientoRequest, cuando: string) {
  const { tipo, cantidad } = datos;
  if (tipo !== "ENTRADA_DISTRIBUCION" && tipo !== "CARGA_INICIAL") {
    const elegido = buscarLote(renglon.lotes, datos.loteId);
    return recalcular(
      renglon,
      renglon.lotes.map((lote) =>
        lote === elegido
          ? { ...lote, cantidad: lote.cantidad + MOVIMIENTO[tipo].signo * cantidad }
          : lote,
      ),
      cuando,
    );
  }

  const codigo = (datos.codigoLote ?? "").trim().toUpperCase();
  const conocido = renglon.lotes.some((lote) => lote.codigo === codigo);
  const lotes = conocido
    ? renglon.lotes.map((lote) =>
        lote.codigo === codigo ? { ...lote, cantidad: lote.cantidad + cantidad } : lote,
      )
    : [
        ...renglon.lotes,
        {
          id: idLocal(codigo),
          codigo,
          fechaVencimiento: datos.fechaVencimiento ?? null,
          cantidad,
          vencido: false,
        },
      ];
  // El almacén trabaja con el costo promedio; la farmacia, con el último precio
  const precioUnitario =
    datos.montoTotal != null
      ? (renglon.cantidad * renglon.precioUnitario + datos.montoTotal) /
        (renglon.cantidad + cantidad)
      : (datos.precioUnitario ?? renglon.precioUnitario);
  return recalcular({ ...renglon, precioUnitario }, lotes, cuando);
}

/** Los mismos cálculos que hace la API al devolver un renglón. */
function recalcular(
  renglon: RenglonInventarioDto,
  nuevos: LoteDto[],
  cuando: string,
): RenglonInventarioDto {
  const hoy = hoyEnCuba();
  const lotes = nuevos
    .map((lote) => ({
      ...lote,
      cantidad: redondear(lote.cantidad),
      vencido: lote.fechaVencimiento !== null && lote.fechaVencimiento < hoy,
    }))
    .filter(({ cantidad }) => cantidad > 0)
    .sort(
      (a, b) =>
        (a.fechaVencimiento ?? "9999").localeCompare(b.fechaVencimiento ?? "9999") ||
        a.codigo.localeCompare(b.codigo),
    );
  const sumar = (elegidos: LoteDto[]) =>
    redondear(elegidos.reduce((suma, { cantidad }) => suma + cantidad, 0));
  const cantidad = sumar(lotes);
  const cantidadVencida = sumar(lotes.filter(({ vencido }) => vencido));
  return {
    ...renglon,
    lotes,
    cantidad,
    cantidadVencida,
    montoTotal: redondear(cantidad * renglon.precioUnitario),
    estadoDisponibilidad: disponibilidad(cantidad - cantidadVencida, renglon),
    nivelConfianza: "VERIFICADA",
    ultimaActualizacionEn: cuando,
  };
}

function disponibilidad(
  disponible: number,
  { minimo, maximo }: Pick<RenglonInventarioDto, "minimo" | "maximo">,
): EstadoDisponibilidad {
  if (disponible <= 0) return "AGOTADO";
  // Sin mínimo, el 20 % del máximo: es el valor por defecto de la API
  const umbral = minimo ?? (maximo === null ? null : maximo * 0.2);
  return umbral !== null && disponible <= umbral ? "BAJO_STOCK" : "DISPONIBLE";
}

/** Renglones que toca el cambio. */
export const afecta = ({ cambio }: Pick<Operacion, "cambio">, renglon: RenglonInventarioDto) => {
  switch (cambio.tipo) {
    case "movimiento":
      return cambio.datos.productoId === renglon.productoId;
    case "conteo":
      return cambio.datos.renglones.some(({ inventarioId }) => inventarioId === renglon.id);
    case "ubicacion":
      return cambio.inventarioId === renglon.id;
  }
};

export function tieneLotesLocales(cambio: Cambio) {
  const ids =
    cambio.tipo === "movimiento"
      ? [cambio.datos.loteId]
      : cambio.tipo === "conteo"
        ? cambio.datos.renglones.flatMap(({ lotes }) => lotes.map(({ loteId }) => loteId))
        : [];
  return ids.some((id) => id?.startsWith(LOTE_LOCAL));
}

/** Cambia los lotes locales por los del servidor, que ya recibió las entradas anteriores. */
export function conLotesDelServidor(cambio: Cambio, inventario: RenglonInventarioDto[]): Cambio {
  const traducir = (loteId: string, renglon: RenglonInventarioDto | undefined) => {
    if (!loteId.startsWith(LOTE_LOCAL)) return loteId;
    const lote = renglon?.lotes.find(({ codigo }) => idLocal(codigo) === loteId);
    if (lote) return lote.id;
    throw new Error(
      `El lote ${loteId.slice(LOTE_LOCAL.length)} no está en el inventario: revisa su entrada.`,
    );
  };

  if (cambio.tipo === "movimiento") {
    const { loteId, productoId } = cambio.datos;
    if (!loteId) return cambio;
    const renglon = inventario.find((candidato) => candidato.productoId === productoId);
    return { ...cambio, datos: { ...cambio.datos, loteId: traducir(loteId, renglon) } };
  }
  if (cambio.tipo === "conteo") {
    return {
      ...cambio,
      datos: {
        ...cambio.datos,
        renglones: cambio.datos.renglones.map(({ inventarioId, lotes }) => {
          const renglon = inventario.find(({ id }) => id === inventarioId);
          return {
            inventarioId,
            lotes: lotes.map((lote) => ({ ...lote, loteId: traducir(lote.loteId, renglon) })),
          };
        }),
      },
    };
  }
  return cambio;
}
