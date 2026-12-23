export function cabecerasSeguridad({ geolocalizacion }: { geolocalizacion: boolean }) {
  const desarrollo = process.env.NODE_ENV !== "production";
  const api = [process.env.NEXT_PUBLIC_API_URL, process.env.API_URL, "http://localhost:5239"]
    .filter((url): url is string => Boolean(url))
    .map((url) => new URL(url).origin);

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${desarrollo ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://*.tile.openstreetmap.org",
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
