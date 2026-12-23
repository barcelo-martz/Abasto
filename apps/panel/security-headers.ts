/**
 * Cabeceras de seguridad del sitio (RNF-10, OWASP A05). La CSP solo deja cargar lo que la app usa de verdad: lo suyo,
 * la API, los mapas de OpenStreetMap y la fuente de iconos de Google. Next.js mete scripts en línea para hidratar las
 * páginas, por eso «unsafe-inline» en scripts; aun así no se puede cargar ningún script de otro sitio.
 */
export function cabecerasSeguridad({ geolocalizacion }: { geolocalizacion: boolean }) {
  const desarrollo = process.env.NODE_ENV !== "production";
  // Las mismas direcciones que usa src/lib/api.ts para llegar a la API
  const api = [process.env.NEXT_PUBLIC_API_URL, process.env.API_URL, "http://localhost:5239"]
    .filter((url): url is string => Boolean(url))
    .map((url) => new URL(url).origin);

  const csp = [
    "default-src 'self'",
    // En desarrollo React necesita eval para el refresco en caliente
    `script-src 'self' 'unsafe-inline'${desarrollo ? " 'unsafe-eval'" : ""}`,
    // Leaflet y los componentes animados ponen estilos en línea
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    // data: y blob: para las vistas previas de fotos y los iconos del mapa
    "img-src 'self' data: blob: https://*.tile.openstreetmap.org",
    // Las fuentes también, porque el service worker del panel las descarga para tenerlas sin conexión
    `connect-src 'self' ${[...new Set(api)].join(" ")} https://fonts.googleapis.com https://fonts.gstatic.com${desarrollo ? " ws:" : ""}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: `camera=(), microphone=(), payment=(), geolocation=(${geolocalizacion ? "self" : ""})`,
    },
  ];
}
