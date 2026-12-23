/** Lado mayor con el que se envía la foto: basta para leer la letra y pesa mucho menos. */
const LADO_MAXIMO = 2400;

/**
 * Prepara la foto antes de enviarla: la endereza según cómo se tomó, la reduce y la vuelve a codificar
 * en JPEG. Al codificarla de nuevo se pierden sus metadatos, como el lugar donde se tomó.
 */
export async function prepararImagen(archivo: File): Promise<Blob> {
  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  } catch {
    throw new Error("No pudimos abrir esa imagen. Usa una foto en JPG o PNG.");
  }

  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const contexto = lienzo.getContext("2d");
  if (!contexto) throw new Error("Tu navegador no pudo preparar la foto.");
  // Fondo blanco: una imagen con transparencia quedaría negra en JPEG
  contexto.fillStyle = "#fff";
  contexto.fillRect(0, 0, lienzo.width, lienzo.height);
  contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();

  return new Promise((resolver, rechazar) =>
    lienzo.toBlob(
      (blob) =>
        blob ? resolver(blob) : rechazar(new Error("Tu navegador no pudo preparar la foto.")),
      "image/jpeg",
      0.9,
    ),
  );
}
