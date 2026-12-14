import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import {
  aGuardarAlmacenRequest,
  aGuardarFarmaciaRequest,
  DiaSemana,
  type AlmacenAdminDto,
  type EstadoUnidad,
  type FarmaciaAdminDto,
  type UnidadFormValues,
} from "@abasto/contracts";

export type TipoUnidad = "FARMACIA" | "ALMACEN";
export type UnidadAdmin = FarmaciaAdminDto | AlmacenAdminDto;

export const ETIQUETA_ESTADO_UNIDAD: Record<EstadoUnidad, string> = {
  ACTIVA: "En servicio",
  CERRADA_TEMPORALMENTE: "Cierre temporal",
  INACTIVA: "Fuera de servicio",
};

export const ETIQUETA_DIA: Record<DiaSemana, string> = {
  LUNES: "Lunes",
  MARTES: "Martes",
  MIERCOLES: "Miércoles",
  JUEVES: "Jueves",
  VIERNES: "Viernes",
  SABADO: "Sábado",
  DOMINGO: "Domingo",
};

/** Lo que cambia entre administrar farmacias y administrar almacenes. */
export const UNIDADES = {
  FARMACIA: {
    plural: "Farmacias",
    descripcion: "Puntos de venta que ve la población, con su ubicación, horario y almacén.",
    crear: "Registrar farmacia",
    vacio: "Todavía no hay farmacias",
    ayudaEstado:
      "En servicio aparece en el mapa y en la disponibilidad. En los otros dos estados deja de ofrecer medicamentos a la población. Sus cuentas e inventario se conservan.",
    codigo: "Ej. F-006",
    ruta: RUTAS.farmacias,
    nueva: `${RUTAS.farmacias}/nuevo`,
    listar: (): Promise<UnidadAdmin[]> => api.admin.listarFarmacias(),
    obtener: (id: string): Promise<UnidadAdmin> => api.admin.obtenerFarmacia(id),
    guardar: (datos: UnidadFormValues, id?: string): Promise<UnidadAdmin> => {
      const request = aGuardarFarmaciaRequest(datos);
      return id ? api.admin.actualizarFarmacia(id, request) : api.admin.crearFarmacia(request);
    },
  },
  ALMACEN: {
    plural: "Almacenes",
    descripcion: "Droguerías que abastecen a las farmacias.",
    crear: "Registrar almacén",
    vacio: "Todavía no hay almacenes",
    ayudaEstado:
      "Para dejarlo fuera de servicio, antes asigna otro almacén a las farmacias que abastece. Sus cuentas e historial se conservan.",
    codigo: "Ej. AL-003",
    ruta: RUTAS.almacenes,
    nueva: `${RUTAS.almacenes}/nuevo`,
    listar: (): Promise<UnidadAdmin[]> => api.admin.listarAlmacenes(),
    obtener: (id: string): Promise<UnidadAdmin> => api.admin.obtenerAlmacen(id),
    guardar: (datos: UnidadFormValues, id?: string): Promise<UnidadAdmin> => {
      const request = aGuardarAlmacenRequest(datos);
      return id ? api.admin.actualizarAlmacen(id, request) : api.admin.crearAlmacen(request);
    },
  },
};

export const esFarmacia = (unidad: UnidadAdmin): unidad is FarmaciaAdminDto =>
  "tipoPropiedad" in unidad;

const DIAS = Object.keys(DiaSemana) as DiaSemana[];
const FIN_DE_SEMANA: DiaSemana[] = ["SABADO", "DOMINGO"];

export function aFormularioUnidad(unidad: UnidadAdmin | null): UnidadFormValues {
  const farmacia = unidad && esFarmacia(unidad) ? unidad : null;
  const publicados = farmacia?.horarios ?? [];
  return {
    codigo: unidad?.codigo ?? "",
    nombre: unidad?.nombre ?? "",
    direccion: unidad?.direccion ?? "",
    telefono: unidad?.telefono ?? "",
    estado: unidad?.estado ?? "ACTIVA",
    provinciaId: unidad?.provinciaId ?? "",
    municipioId: unidad?.municipioId ?? "",
    latitud: unidad?.latitud?.toString() ?? "",
    longitud: unidad?.longitud?.toString() ?? "",
    tipoPropiedad: farmacia?.tipoPropiedad ?? "ESTATAL",
    almacenId: farmacia?.almacenId ?? "",
    tieneConexionFija: farmacia?.tieneConexionFija ?? false,
    publicaHorario: publicados.length > 0,
    horarios: DIAS.map((diaSemana) => {
      const horario = publicados.find((h) => h.diaSemana === diaSemana);
      return {
        diaSemana,
        abierto:
          publicados.length > 0 ? horario?.cerrado === false : !FIN_DE_SEMANA.includes(diaSemana),
        abreA: horario?.abreA?.slice(0, 5) ?? "08:00",
        cierraA: horario?.cierraA?.slice(0, 5) ?? "17:00",
      };
    }),
  };
}
