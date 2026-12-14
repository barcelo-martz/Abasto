import { disponibleDe, nombreDe, urgencia } from "@/features/pharmacy/stock";
import { sinAcentos } from "@/lib/text";
import type {
  ExistenciaMunicipalDto,
  FarmaciaMunicipalDto,
  ProductoMunicipalDto,
  StockMunicipalDto,
} from "@abasto/contracts";

/** Un producto en una farmacia. */
export interface FilaStock extends ExistenciaMunicipalDto {
  farmacia: FarmaciaMunicipalDto;
  producto: ProductoMunicipalDto;
}

/** Un producto en todo el municipio. */
export interface ResumenProducto {
  producto: ProductoMunicipalDto;
  disponible: number;
  conExistencia: number;
  agotado: FarmaciaMunicipalDto[];
  pocaExistencia: FarmaciaMunicipalDto[];
  /** Farmacias que no lo tienen en su inventario: no se sabe si lo manejan. */
  sinRegistrar: FarmaciaMunicipalDto[];
}

export const requiereAtencion = ({
  estadoDisponibilidad,
}: Pick<ExistenciaMunicipalDto, "estadoDisponibilidad">) =>
  estadoDisponibilidad === "AGOTADO" || estadoDisponibilidad === "BAJO_STOCK";

export const faltaEnAlguna = ({ agotado, pocaExistencia }: ResumenProducto) =>
  agotado.length > 0 || pocaExistencia.length > 0;

const porNombre = (a: ProductoMunicipalDto, b: ProductoMunicipalDto) =>
  a.nombre.localeCompare(b.nombre, "es") || a.codigo.localeCompare(b.codigo);

/** Una fila por farmacia y producto; primero lo que más urge reponer. */
export function filasDe({ farmacias, productos, existencias }: StockMunicipalDto): FilaStock[] {
  const porFarmacia = new Map(farmacias.map((farmacia) => [farmacia.id, farmacia]));
  const porProducto = new Map(productos.map((producto) => [producto.id, producto]));
  return existencias
    .flatMap((existencia) => {
      const farmacia = porFarmacia.get(existencia.farmaciaId);
      const producto = porProducto.get(existencia.productoId);
      return farmacia && producto ? [{ ...existencia, farmacia, producto }] : [];
    })
    .sort(
      (a, b) =>
        urgencia(a) - urgencia(b) ||
        porNombre(a.producto, b.producto) ||
        a.farmacia.nombre.localeCompare(b.farmacia.nombre, "es"),
    );
}

/** Una fila por producto; primero los que faltan en más farmacias. */
export function resumenPorProducto(
  filas: FilaStock[],
  { farmacias, productos }: StockMunicipalDto,
): ResumenProducto[] {
  const filasDeProducto = new Map<string, FilaStock[]>();
  for (const fila of filas) {
    const suyas = filasDeProducto.get(fila.productoId);
    if (suyas) suyas.push(fila);
    else filasDeProducto.set(fila.productoId, [fila]);
  }
  return productos
    .map((producto) => {
      const suyas = filasDeProducto.get(producto.id) ?? [];
      const registradas = new Set(suyas.map(({ farmaciaId }) => farmaciaId));
      const en = (estado: ExistenciaMunicipalDto["estadoDisponibilidad"]) =>
        suyas
          .filter(({ estadoDisponibilidad }) => estadoDisponibilidad === estado)
          .map(({ farmacia }) => farmacia);
      return {
        producto,
        disponible: suyas.reduce((suma, fila) => suma + disponibleDe(fila), 0),
        conExistencia: suyas.filter((fila) => disponibleDe(fila) > 0).length,
        agotado: en("AGOTADO"),
        pocaExistencia: en("BAJO_STOCK"),
        sinRegistrar: farmacias.filter(({ id }) => !registradas.has(id)),
      };
    })
    .sort(
      (a, b) =>
        b.agotado.length - a.agotado.length ||
        b.pocaExistencia.length - a.pocaExistencia.length ||
        porNombre(a.producto, b.producto),
    );
}

export function coincideProducto(producto: ProductoMunicipalDto, consulta: string) {
  const texto = `${nombreDe(producto)} ${producto.codigo} ${producto.categoria}`;
  return sinAcentos(texto).includes(sinAcentos(consulta.trim()));
}
