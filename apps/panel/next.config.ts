import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@abasto/contracts"],
  // Identifica cada compilación: el service worker renueva con ella lo que guardó
  env: { NEXT_PUBLIC_VERSION: String(Date.now()) },
  async headers() {
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }];
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/login",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
