import type { NextConfig } from "next";
import { cabecerasSeguridad } from "./security-headers";

const nextConfig: NextConfig = {
  transpilePackages: ["@abasto/contracts"],
  poweredByHeader: false,
  async headers() {
    // La búsqueda, Mi lista y el recorrido piden la ubicación
    return [{ source: "/:path*", headers: cabecerasSeguridad({ geolocalizacion: true }) }];
  },
};

export default nextConfig;
