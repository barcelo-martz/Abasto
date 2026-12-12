import { crearApi, crearClienteHttp } from "@abasto/contracts";
import { obtenerSesion } from "@/features/auth/session";

const http = crearClienteHttp({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? process.env.API_URL ?? "http://localhost:5239",
  obtenerToken: () => obtenerSesion()?.accessToken,
});

export const api = crearApi(http);
