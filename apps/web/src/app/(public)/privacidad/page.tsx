import { LegalPage, type LegalSection } from "@/components/layout/legal-page";
import { CORREO_SOPORTE } from "@/config/contact";
import { RUTAS } from "@/config/routes";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Política de privacidad" };

const correo = <a href={`mailto:${CORREO_SOPORTE}`}>{CORREO_SOPORTE}</a>;

/** Describe lo que el sistema hace hoy: revisar si cambian los datos que se guardan. */
const SECCIONES: LegalSection[] = [
  {
    id: "datos",
    title: "Qué datos guardamos",
    content: (
      <>
        <p>
          Puedes buscar medicamentos y farmacias sin crear una cuenta y sin darnos tus datos. Si te
          registras, guardamos:
        </p>
        <ul>
          <li>Tu nombre, apellidos y correo electrónico.</li>
          <li>La provincia y el municipio que eliges.</li>
          <li>Tu contraseña cifrada de forma irreversible: nadie puede leerla.</li>
          <li>
            La fecha de tu último acceso y, por cada sesión, la dirección IP y el navegador desde
            los que entraste.
          </li>
          <li>
            Un registro de las acciones importantes sobre tu cuenta, como verificar el correo o
            cambiar la contraseña.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "uso",
    title: "Para qué los usamos",
    content: (
      <ul>
        <li>Crear tu cuenta, verificar tu correo y permitirte entrar.</li>
        <li>Proteger tu cuenta: detectar intentos fallidos y bloquear accesos sospechosos.</li>
        <li>Enviarte los correos necesarios para verificarla o recuperarla.</li>
      </ul>
    ),
  },
  {
    id: "ubicacion",
    title: "Tu ubicación y tus búsquedas",
    content: (
      <>
        <p>
          Solo usamos tu ubicación si pulsas «Usar mi ubicación» y das permiso en el navegador. Se
          envía para calcular la distancia a cada farmacia y no se guarda en tu cuenta. Puedes
          retirar el permiso cuando quieras desde el navegador.
        </p>
        <p>No guardamos un historial de los medicamentos que buscas.</p>
      </>
    ),
  },
  {
    id: "recetas",
    title: "Recetas",
    content: (
      <>
        <p>
          Cuando lees una receta, tu navegador reduce la foto y le quita los datos que la cámara
          guarda en ella, como el lugar donde se tomó. Después nos la envía para leer el texto en
          nuestro propio servidor, sin pasarla a otras empresas.
        </p>
        <p>
          No guardamos la foto ni el texto leído: se usan para darte la lista de medicamentos y se
          descartan. Solo se conserva lo que tú decidas añadir a tu lista.
        </p>
      </>
    ),
  },
  {
    id: "navegador",
    title: "Qué se guarda en tu navegador",
    content: (
      <p>
        Al iniciar sesión, tu navegador guarda los datos de la sesión para no pedirte la contraseña
        en cada página. Se borran al cerrar sesión. Si no marcas «Recordar sesión», se borran
        también al cerrar la pestaña. No usamos cookies de publicidad ni de seguimiento.
      </p>
    ),
  },
  {
    id: "terceros",
    title: "Servicios externos",
    content: (
      <>
        <p>
          Algunas partes de Abasto se cargan desde otros servicios, que reciben tu dirección IP como
          cualquier sitio que visitas:
        </p>
        <ul>
          <li>OpenStreetMap, para mostrar los mapas.</li>
          <li>Google Fonts, para mostrar los iconos.</li>
          <li>
            Google Maps, solo si pulsas «Cómo llegar». Se abre en otra pestaña y se rige por su
            propia política.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "derechos",
    title: "Tus derechos",
    content: (
      <>
        <p>
          La Ley 149 de Protección de Datos Personales te permite conocer los datos que tenemos
          sobre ti, pedir que los corrijamos y solicitar que los eliminemos.
        </p>
        <p>Para ejercerlos, escríbenos a {correo} desde el correo de tu cuenta.</p>
      </>
    ),
  },
];

export default function PrivacidadPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      description="Qué datos tuyos usa Abasto, para qué y cómo puedes controlarlos."
      updated="12 de diciembre de 2026"
      sections={SECCIONES}
      related={{ label: "Leer los términos de uso", href: RUTAS.terminos }}
    />
  );
}
