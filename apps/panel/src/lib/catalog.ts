import type {
  FormaFarmaceutica,
  TipoProducto,
  UnidadInventario,
  ViaAdministracion,
} from "@abasto/contracts";

export const ETIQUETA_TIPO: Record<TipoProducto, string> = {
  MEDICAMENTO: "Medicamento",
  INSUMO: "Insumo",
};

export const ETIQUETA_FORMA: Record<FormaFarmaceutica, string> = {
  TABLETA: "Tableta",
  CAPSULA: "Cápsula",
  JARABE: "Jarabe",
  SUSPENSION: "Suspensión",
  SOLUCION: "Solución",
  INYECTABLE: "Inyectable",
  CREMA: "Crema",
  UNGUENTO: "Ungüento",
  GOTAS: "Gotas",
  INHALADOR: "Inhalador",
  SUPOSITORIO: "Supositorio",
  PARCHE: "Parche",
  OTRA: "Otra forma",
};

export const ETIQUETA_VIA: Record<ViaAdministracion, string> = {
  ORAL: "Oral",
  SUBLINGUAL: "Sublingual",
  TOPICA: "Tópica",
  INHALATORIA: "Inhalatoria",
  OFTALMICA: "Oftálmica",
  OTICA: "Ótica",
  NASAL: "Nasal",
  RECTAL: "Rectal",
  PARENTERAL: "Parenteral",
  OTRA: "Otra vía",
};

export const ETIQUETA_UNIDAD: Record<UnidadInventario, string> = {
  UNIDAD: "Unidad",
  TABLETA: "Tableta",
  CAPSULA: "Cápsula",
  FRASCO: "Frasco",
  TUBO: "Tubo",
  AMPOLLETA: "Ampolleta",
  SOBRE: "Sobre",
  CAJA: "Caja",
  BLISTER: "Blíster",
};
