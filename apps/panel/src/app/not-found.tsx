import { RUTAS } from "@/config/routes";
import { Button, Icon, Isotype, Logo } from "@abasto/ui";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Página no encontrada (404) · Panel" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_top,#17375b_0%,#08121f_55%,#050b12_100%)] p-space-lg text-white md:p-space-xl">
      <div className="flex items-center gap-space-sm">
        <Logo variant="inverse" size={36} />
        <span className="font-body-sm text-body-sm text-primary-fixed">Panel de gestión</span>
      </div>

      <div className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-space-lg py-space-2xl text-center">
        {/* «404» con la caja de Abasto en lugar del cero. */}
        <p className="flex items-center gap-space-sm font-headline text-[8rem] font-extrabold leading-none sm:text-[11rem]">
          <span className="sr-only">Error 404</span>
          <span aria-hidden="true" className="animate-rise">
            4
          </span>
          <Isotype
            variant="inverse"
            className="h-[0.86em] w-[0.86em] animate-pop [animation-delay:300ms]"
          />
          <span aria-hidden="true" className="animate-rise [animation-delay:100ms]">
            4
          </span>
        </p>
        <div className="flex animate-rise flex-col items-center gap-space-sm [animation-delay:150ms]">
          <h1 className="text-balance font-headline-xl-mobile text-headline-xl-mobile md:font-headline-xl md:text-headline-xl">
            Esta página no existe
          </h1>
          <p className="max-w-[48ch] text-pretty font-body-lg text-body-lg text-primary-fixed">
            La dirección no corresponde a ninguna sección del panel. Revisa el enlace o vuelve a tu
            área de trabajo.
          </p>
        </div>
        {/* La raíz redirige al área de cada rol, o al acceso si no hay sesión. */}
        <Button
          asChild
          variant="clinical"
          size="lg"
          className="animate-rise [animation-delay:250ms]"
        >
          <Link href={RUTAS.inicio}>
            <Icon name="dashboard" size={20} />
            Volver a mi área
          </Link>
        </Button>
      </div>
    </main>
  );
}
