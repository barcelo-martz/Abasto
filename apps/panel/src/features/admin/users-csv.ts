import type { EstadoUsuario, RolUsuario, UsuarioAdminDto } from "@abasto/contracts";
import { nombreCompleto, unidadDe } from "./lib";

const fecha = new Intl.DateTimeFormat("es-CU", { dateStyle: "medium", timeStyle: "short" });

export const fechaAcceso = (valor: string | null) =>
  valor ? fecha.format(new Date(valor)) : "Nunca ha entrado";

/** Descarga el listado visible como CSV (con BOM para que Excel respete las tildes). */
export function exportarUsuariosCsv(
  usuarios: UsuarioAdminDto[],
  etiquetas: { roles: Record<RolUsuario, string>; estados: Record<EstadoUsuario, string> },
) {
  const escapar = (valor: string) => `"${valor.replaceAll('"', '""')}"`;
  const filas = [
    ["Nombre", "Correo", "Rol", "Unidad", "Estado", "Ultimo acceso"],
    ...usuarios.map((usuario) => [
      nombreCompleto(usuario),
      usuario.correo,
      etiquetas.roles[usuario.rol],
      unidadDe(usuario),
      etiquetas.estados[usuario.estado],
      fechaAcceso(usuario.ultimoAccesoEn),
    ]),
  ];
  const archivo = new Blob(
    [`\uFEFF${filas.map((fila) => fila.map(escapar).join(",")).join("\r\n")}`],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = "directorio-usuarios.csv";
  enlace.click();
  URL.revokeObjectURL(url);
}
