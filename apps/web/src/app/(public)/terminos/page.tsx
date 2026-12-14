import { LegalPage, type LegalSection } from "@/components/layout/legal-page";
import { CORREO_SOPORTE } from "@/config/contact";
import { RUTAS } from "@/config/routes";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Términos de uso" };

const SECCIONES: LegalSection[] = [
  {
    id: "servicio",
    title: "Qué ofrece Abasto",
    content: (
      <p>
        Abasto te muestra qué farmacias declaran existencia de un medicamento y cuándo se actualizó
        ese dato. No vende ni reserva medicamentos, ni los entrega a domicilio.
      </p>
    ),
  },
  {
    id: "disponibilidad",
    title: "La disponibilidad puede cambiar",
    content: (
      <>
        <p>
          Cada farmacia declara sus existencias y estas cambian a lo largo del día. Un resultado no
          garantiza que encuentres el producto al llegar.
        </p>
        <p>
          Antes de ir, revisa la <Link href={RUTAS.etiquetas}>etiqueta de confianza</Link> y
          confirma con la farmacia.
        </p>
      </>
    ),
  },
  {
    id: "salud",
    title: "No sustituye a un profesional de la salud",
    content: (
      <p>
        La guía de medicamentos y las alternativas por principio activo son solo informativas. No
        cambies, suspendas ni sustituyas un tratamiento sin consultar a un profesional.
      </p>
    ),
  },
  {
    id: "cuenta",
    title: "Tu cuenta",
    content: (
      <ul>
        <li>Usa datos verdaderos y un correo al que tengas acceso.</li>
        <li>No compartas tu contraseña. Si crees que alguien la conoce, cámbiala.</li>
        <li>Tras varios intentos fallidos, el acceso se bloquea durante un tiempo.</li>
      </ul>
    ),
  },
  {
    id: "uso",
    title: "Uso responsable",
    content: (
      <>
        <p>Al usar Abasto te comprometes a no:</p>
        <ul>
          <li>Intentar entrar en cuentas o áreas que no son tuyas.</li>
          <li>Sobrecargar el servicio con consultas automáticas.</li>
          <li>Usar la información para acaparar o revender medicamentos.</li>
        </ul>
        <p>Podemos bloquear las cuentas que incumplan estas condiciones.</p>
      </>
    ),
  },
  {
    id: "cambios",
    title: "Cambios y contacto",
    content: (
      <p>
        Si cambiamos estos términos, publicaremos aquí la nueva versión con su fecha. Para cualquier
        duda, escríbenos a <a href={`mailto:${CORREO_SOPORTE}`}>{CORREO_SOPORTE}</a>.
      </p>
    ),
  },
];

export default function TerminosPage() {
  return (
    <LegalPage
      title="Términos de uso"
      description="Las condiciones para usar Abasto, explicadas de forma sencilla."
      updated="12 de diciembre de 2026"
      sections={SECCIONES}
      related={{ label: "Leer la política de privacidad", href: RUTAS.privacidad }}
    />
  );
}
