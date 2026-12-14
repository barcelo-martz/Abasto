import { Icon, PageHeader } from "@abasto/ui";

export interface AreaInProgressProps {
  title: string;
  description: string;
  /** Lo que incluirá el área. */
  features: { icon: string; title: string; text: string }[];
}

/** Área cuyo contenido todavía no está disponible. */
export function AreaInProgress({ title, description, features }: AreaInProgressProps) {
  return (
    <div className="flex flex-col gap-space-xl">
      <PageHeader title={title} description={description} />
      <section className="rounded-3xl bg-surface-container-lowest p-space-lg shadow-card md:p-space-2xl">
        <h2 className="font-headline-lg text-headline-lg text-primary">
          Esta área está en preparación
        </h2>
        <p className="mt-space-xs max-w-[60ch] font-body-md text-body-md text-on-surface-variant">
          Todavía no puedes trabajar desde aquí. Cuando esté lista, encontrarás:
        </p>
        <ul className="mt-space-xl grid gap-space-xl md:grid-cols-3">
          {features.map((feature) => (
            <li key={feature.title} className="flex flex-col gap-space-xs">
              <Icon name={feature.icon} size={28} className="text-secondary" />
              <h3 className="mt-space-xs font-headline-sm text-headline-sm text-primary">
                {feature.title}
              </h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">{feature.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
