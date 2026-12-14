import { PageHero } from "@/components/layout/page-hero";
import { CORREO_SOPORTE } from "@/config/contact";
import { RUTAS } from "@/config/routes";
import { SectionContainer } from "@/features/home";
import { Button, Icon, LinkCard } from "@abasto/ui";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Contacto" };

export default function ContactoPage() {
  return (
    <>
      <PageHero
        crumbs={[{ label: "Contacto" }]}
        title="¿En qué podemos ayudarte?"
        description="Escríbenos si encontraste un dato incorrecto, tienes problemas con tu cuenta o quieres hacernos una sugerencia."
      >
        <Button asChild variant="secondary" size="lg" className="bg-white hover:bg-primary-fixed">
          <a href={`mailto:${CORREO_SOPORTE}`}>
            <Icon name="mail" size={20} />
            {CORREO_SOPORTE}
          </a>
        </Button>
      </PageHero>
      <SectionContainer className="py-space-3xl">
        <h2 className="font-headline-lg text-headline-lg text-primary">
          Quizá lo resuelvas más rápido aquí
        </h2>
        <div className="mt-space-lg grid gap-space-lg md:grid-cols-2">
          <LinkCard
            title="Hablar con una farmacia"
            description="Consulta la dirección, el horario y el teléfono de cada farmacia de la red."
            icon="local_pharmacy"
            href={RUTAS.farmacias}
            linkLabel="Ver el directorio"
            linkComponent={Link}
          />
          <LinkCard
            title="Entender un resultado"
            description="Qué significa cada etiqueta y cuánto confiar en el dato que muestra."
            icon="verified"
            href={RUTAS.etiquetas}
            linkLabel="Ver las etiquetas"
            linkComponent={Link}
          />
        </div>
      </SectionContainer>
    </>
  );
}
