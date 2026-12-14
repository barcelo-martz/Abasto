import type {
  FormaFarmaceutica,
  TipoProducto,
  UnidadInventario,
  ViaAdministracion,
} from "../enums";

export interface GuardarProductoRequest {
  codigo: string;
  nombre: string;
  nombreComercial: string | null;
  tipo: TipoProducto;
  /** Si no existe una categoría con ese nombre, la API la crea. */
  categoria: string;
  formaFarmaceutica: FormaFarmaceutica | null;
  viaAdministracion: ViaAdministracion | null;
  concentracion: string | null;
  presentacion: string | null;
  unidadInventario: UnidadInventario;
  requiereReceta: boolean;
  principiosActivos: { nombre: string; cantidad: number | null; unidad: string | null }[];
  guia: {
    paraQueSirve: string;
    descripcion: string | null;
    advertencias: string | null;
    conservacion: string | null;
    fuente: string | null;
  } | null;
}
