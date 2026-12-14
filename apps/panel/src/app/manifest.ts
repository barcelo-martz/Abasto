import type { MetadataRoute } from "next";

/** Para instalar el panel en la computadora o el teléfono de la farmacia. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Abasto · Panel de gestión",
    short_name: "Abasto",
    description: "Existencias de farmacias y almacenes, también sin conexión.",
    lang: "es",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    background_color: "#002444",
    theme_color: "#002444",
    icons: [192, 512].flatMap((lado) =>
      (["any", "maskable"] as const).map((purpose) => ({
        src: `/icons/panel-${lado}.png`,
        sizes: `${lado}x${lado}`,
        type: "image/png",
        purpose,
      })),
    ),
  };
}
