import { z } from "zod";
import { DiaSemana, EstadoUnidad, TipoPropiedadFarmacia } from "../enums";
import type { GuardarAlmacenRequest, GuardarFarmaciaRequest } from "../types";
import { horarioFarmaciaDtoSchema } from "./catalogo";

const unidadAdminDtoSchema = z.object({
  id: z.guid(),
  codigo: z.string(),
  nombre: z.string(),
  direccion: z.string(),
  telefono: z.string().nullable(),
  estado: z.enum(EstadoUnidad),
  provinciaId: z.guid(),
  provincia: z.string(),
});

export const farmaciaAdminDtoSchema = unidadAdminDtoSchema.extend({
  municipioId: z.guid(),
  municipio: z.string(),
  latitud: z.number(),
  longitud: z.number(),
  tipoPropiedad: z.enum(TipoPropiedadFarmacia),
  almacenId: z.guid().nullable(),
  almacen: z.string().nullable(),
  tieneConexionFija: z.boolean(),
  horarios: z.array(horarioFarmaciaDtoSchema),
});
export type FarmaciaAdminDto = z.infer<typeof farmaciaAdminDtoSchema>;
export const farmaciasAdminSchema = z.array(farmaciaAdminDtoSchema);

/** Los almacenes registrados antes de pedir el municipio no lo tienen, ni ubicación. */
export const almacenAdminDtoSchema = unidadAdminDtoSchema.extend({
  municipioId: z.guid().nullable(),
  municipio: z.string().nullable(),
  latitud: z.number().nullable(),
  longitud: z.number().nullable(),
  farmacias: z.number().int().nonnegative(),
});
export type AlmacenAdminDto = z.infer<typeof almacenAdminDtoSchema>;
export const almacenesAdminSchema = z.array(almacenAdminDtoSchema);

const texto = (max: number) => z.string().trim().max(max, `No puede superar ${max} caracteres.`);

/** Lee una coordenada escrita con punto o con coma; NaN si no es un número. */
export const leerCoordenada = (valor: string) =>
  valor.trim() ? Number(valor.trim().replace(",", ".")) : Number.NaN;

// Los límites de Cuba descubren el error más común: coordenadas intercambiadas o sin signo
const coordenada = (min: number, max: number, mensaje: string) =>
  z.string().refine((valor) => {
    const numero = leerCoordenada(valor);
    return numero >= min && numero <= max;
  }, mensaje);

const camposUnidad = {
  codigo: texto(30).min(1, "Escribe el código."),
  nombre: texto(150).min(1, "Escribe el nombre."),
  direccion: texto(250).min(1, "Escribe la dirección."),
  telefono: texto(30),
  estado: z.enum(EstadoUnidad),
  provinciaId: z.string(),
  municipioId: z.string().min(1, "Elige el municipio."),
  latitud: coordenada(19.5, 23.6, "Marca el mapa o escribe una latitud entre 19,5 y 23,6."),
  longitud: coordenada(-85.2, -73.9, "Marca el mapa o escribe una longitud entre -85,2 y -73,9."),
  tipoPropiedad: z.enum(TipoPropiedadFarmacia),
  almacenId: z.string(),
  tieneConexionFija: z.boolean(),
  publicaHorario: z.boolean(),
  horarios: z.array(
    z.object({
      diaSemana: z.enum(DiaSemana),
      abierto: z.boolean(),
      abreA: z.string(),
      cierraA: z.string(),
    }),
  ),
};

/** Sirve para farmacias y almacenes; en un almacén, los campos de farmacia quedan en su valor inicial. */
export const unidadFormSchema = z.object(camposUnidad).superRefine((datos, contexto) => {
  if (!datos.publicaHorario) return;
  datos.horarios.forEach((dia, i) => {
    if (dia.abierto && (!dia.abreA || !dia.cierraA || dia.abreA === dia.cierraA))
      contexto.addIssue({
        code: "custom",
        path: ["horarios", i, "abreA"],
        message: "Escribe una hora de apertura y otra de cierre distintas.",
      });
  });
});
export type UnidadFormValues = z.infer<typeof unidadFormSchema>;

export const aGuardarAlmacenRequest = (datos: UnidadFormValues): GuardarAlmacenRequest => ({
  codigo: datos.codigo,
  nombre: datos.nombre,
  direccion: datos.direccion,
  telefono: datos.telefono || null,
  estado: datos.estado,
  municipioId: datos.municipioId,
  latitud: leerCoordenada(datos.latitud),
  longitud: leerCoordenada(datos.longitud),
});

const conSegundos = (hora: string) => (hora.length === 5 ? `${hora}:00` : hora);

export const aGuardarFarmaciaRequest = (datos: UnidadFormValues): GuardarFarmaciaRequest => ({
  ...aGuardarAlmacenRequest(datos),
  tipoPropiedad: datos.tipoPropiedad,
  almacenId: datos.almacenId || null,
  tieneConexionFija: datos.tieneConexionFija,
  horarios: datos.publicaHorario
    ? datos.horarios.map(({ diaSemana, abierto, abreA, cierraA }) => ({
        diaSemana,
        abreA: abierto ? conSegundos(abreA) : null,
        cierraA: abierto ? conSegundos(cierraA) : null,
        cerrado: !abierto,
      }))
    : [],
});
