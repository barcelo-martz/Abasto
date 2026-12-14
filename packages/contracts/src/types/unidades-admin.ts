import type { DiaSemana, EstadoUnidad, TipoPropiedadFarmacia } from "../enums";

export interface GuardarAlmacenRequest {
  codigo: string;
  nombre: string;
  direccion: string;
  telefono: string | null;
  estado: EstadoUnidad;
  municipioId: string;
  latitud: number;
  longitud: number;
}

export interface GuardarFarmaciaRequest extends GuardarAlmacenRequest {
  tipoPropiedad: TipoPropiedadFarmacia;
  almacenId: string | null;
  tieneConexionFija: boolean;
  /** Vacío si todavía no se publica el horario. */
  horarios: {
    diaSemana: DiaSemana;
    abreA: string | null;
    cierraA: string | null;
    cerrado: boolean;
  }[];
}
