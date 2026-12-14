import { RUTAS } from "@/config/routes";
import { HeroSearchForm, SectionContainer, TERRITORIOS_DEMO } from "@/features/home";
import { Button, Icon, Logo, CityMap } from "@abasto/ui";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Página no encontrada (404)" };

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col bg-primary text-on-primary">
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <CityMap />
        <div className="absolute inset-0 bg-primary/70" />
      </div>
      <SectionContainer className="relative flex flex-1 flex-col py-space-lg">
        <Link href={RUTAS.inicio} aria-label="Ir al inicio" className="w-fit rounded-lg">
          <Logo variant="inverse" size={36} />
        </Link>

        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-space-lg py-space-2xl text-center">
          <NotFoundCode />
          <div className="flex animate-rise flex-col items-center gap-space-sm [animation-delay:150ms]">
            <h1 className="text-balance font-headline-xl-mobile text-headline-xl-mobile text-white md:font-headline-xl md:text-headline-xl">
              Esta página no existe
            </h1>
            <p className="max-w-[52ch] text-pretty font-body-lg text-body-lg text-primary-fixed">
              Puede que la dirección esté mal escrita o que la página se haya eliminado. Revisa el
              enlace o continúa desde aquí.
            </p>
          </div>
          <div className="flex animate-rise flex-wrap justify-center gap-space-sm [animation-delay:250ms]">
            <Button asChild variant="secondary" size="lg" className="bg-white">
              <Link href={RUTAS.inicio}>
                <Icon name="home" size={20} />
                Ir al inicio
              </Link>
            </Button>
            <Button
              asChild
              variant="secondary"
              size="lg"
              className="bg-white/10 text-white hover:bg-white/20"
            >
              <Link href={RUTAS.farmacias}>Ver farmacias</Link>
            </Button>
          </div>
          <div className="mt-space-md w-full animate-rise text-left [animation-delay:350ms]">
            <p className="mb-space-sm text-center font-body-md text-body-md text-primary-fixed">
              ¿Buscabas un medicamento?
            </p>
            <HeroSearchForm territorios={TERRITORIOS_DEMO} />
          </div>
        </div>
      </SectionContainer>
    </main>
  );
}

/** «404» con un marcador de mapa sin destino en lugar del cero. */
function NotFoundCode() {
  return (
    <p className="flex items-center gap-space-xs font-headline text-[8rem] font-extrabold leading-none text-white sm:text-[11rem]">
      <span className="sr-only">Error 404</span>
      <span aria-hidden="true" className="animate-rise">
        4
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 130"
        className="h-[0.86em] w-auto origin-bottom animate-pop [animation-delay:300ms]"
      >
        <path
          d="M50 4C24 4 4 24 4 49c0 33 46 77 46 77s46-44 46-77C96 24 76 4 50 4Z"
          className="fill-secondary-fixed-dim"
        />
        <text
          x="50"
          y="70"
          textAnchor="middle"
          className="fill-primary font-headline text-[58px] font-extrabold"
        >
          ?
        </text>
      </svg>
      <span aria-hidden="true" className="animate-rise [animation-delay:100ms]">
        4
      </span>
    </p>
  );
}
