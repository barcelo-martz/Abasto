/*
 * Permite abrir el panel sin conexión. Solo guarda la aplicación (páginas, código, fuentes e imágenes):
 * los datos y los cambios sin enviar los lleva features/sync. Las páginas no traen datos del usuario,
 * porque cada una los pide a la API desde el navegador.
 */
const VERSION = new URL(self.location.href).searchParams.get("v") ?? "0";
const CACHE = `abasto-panel-${VERSION}`;
const FUENTES = "abasto-fuentes";
const ESPERA_MS = 5_000;

/** Lo que hace falta para trabajar sin conexión aunque nunca se haya abierto esa página. */
const PAGINAS = [
  "/login",
  "/perfil",
  "/farmacia",
  "/farmacia/inventario",
  "/farmacia/inventario/actualizar",
  "/farmacia/movimientos",
  "/farmacia/recepciones",
  "/almacen",
  "/almacen/inventario",
  "/almacen/inventario/actualizar",
  "/almacen/movimientos",
  "/almacen/distribuciones",
];

self.addEventListener("install", (evento) => evento.waitUntil(preparar()));

async function preparar() {
  const cache = await caches.open(CACHE);
  const recursos = new Set();
  await Promise.all(
    PAGINAS.map(async (pagina) => {
      const respuesta = await fetch(pagina, { cache: "no-store" });
      if (!esGuardable(respuesta)) throw new Error(`No se pudo guardar ${pagina}`);
      const html = await respuesta.clone().text();
      for (const [recurso] of html.matchAll(/\/_next\/static\/[^"'\\\s)<>]+/g))
        recursos.add(recurso);
      for (const [, hoja] of html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g))
        recursos.add(hoja.replaceAll("&amp;", "&"));
      await cache.put(pagina, respuesta);
    }),
  );
  // Un recurso suelto que falle se guardará al usarlo
  await Promise.allSettled([...recursos].map(guardarRecurso));
}

async function guardarRecurso(url) {
  const respuesta = await desdeCache(new Request(url, { mode: "cors", credentials: "omit" }));
  if (!url.startsWith("https://fonts.googleapis.com")) return;
  const css = await respuesta.clone().text();
  const archivos = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)];
  await Promise.all(
    archivos.map(([, archivo]) =>
      desdeCache(new Request(archivo, { mode: "cors", credentials: "omit" })),
    ),
  );
}

self.addEventListener("activate", (evento) =>
  evento.waitUntil(
    (async () => {
      for (const nombre of await caches.keys())
        if (nombre.startsWith("abasto-panel-") && nombre !== CACHE) await caches.delete(nombre);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    evento.respondWith(desdeCache(new Request(url, { mode: "cors", credentials: "omit" })));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") evento.respondWith(abrirPagina(evento, url));
  else if (/^\/(_next\/static|images|icons)\//.test(url.pathname))
    evento.respondWith(desdeCache(request));
  // Navegación interna de Next: si falla, Next abre la página completa y la sirve el caso de arriba
  else if (url.searchParams.has("_rsc"))
    evento.respondWith(conLimite(request).catch(() => Response.error()));
});

const esGuardable = (respuesta) => respuesta.ok && !respuesta.redirected;

/** El código lleva la versión en el nombre y las fuentes no cambian: lo guardado siempre vale. */
async function desdeCache(request) {
  const { origin } = new URL(request.url);
  const cache = await caches.open(origin === self.location.origin ? CACHE : FUENTES);
  const guardado = await cache.match(request);
  if (guardado) return guardado;
  const respuesta = await fetch(request);
  if (esGuardable(respuesta)) await cache.put(request, respuesta.clone());
  return respuesta;
}

/** Primero la red, para tener siempre la última versión; si no responde, lo guardado. */
async function abrirPagina(evento, url) {
  const cache = await caches.open(CACHE);
  try {
    const respuesta = await conLimite(evento.request);
    if (respuesta.status >= 500) throw new Error("Servidor no disponible");
    // Con parámetros la página es de un producto concreto: no sirve para las demás
    if (esGuardable(respuesta) && url.search === "")
      evento.waitUntil(cache.put(url.pathname, respuesta.clone()));
    return respuesta;
  } catch {
    return (await cache.match(url.pathname)) ?? paginaSinConexion();
  }
}

async function conLimite(request) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_MS);
  try {
    return await fetch(request, { signal: control.signal });
  } finally {
    clearTimeout(reloj);
  }
}

const paginaSinConexion = () =>
  new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Sin conexión · Abasto</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{margin:0;min-height:100vh;display:grid;place-content:center;padding:24px;font:16px/1.5 system-ui,sans-serif;background:#f8f9ff;color:#002444}
main{max-width:26rem}h1{font-size:1.5rem;margin:0 0 8px}p{margin:0 0 24px}
a{display:inline-block;padding:12px 20px;border-radius:12px;background:#002444;color:#fff;text-decoration:none;font-weight:600}
</style></head><body><main><h1>Esta página necesita conexión</h1>
<p>Puedes seguir trabajando con el inventario: los cambios se guardan en este dispositivo.</p>
<a href="/login">Volver al panel</a></main></body></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
