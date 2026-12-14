import { RUTAS } from "@/config/routes";
import { DEMO_ROUTE, DEMO_START, DEMO_STOPS } from "@/features/home/data/demo-route";
import { AuthLayout, MapPin, MapRoute, type AuthLayoutProps } from "@abasto/ui";
import Link from "next/link";

export type AuthShellProps = Pick<
  AuthLayoutProps,
  "title" | "description" | "pitch" | "points" | "back" | "children"
>;

/** Marco de acceso del portal: el mapa muestra el mismo recorrido que el Inicio. */
export function AuthShell({
  back = { href: RUTAS.inicio, label: "Volver al inicio" },
  ...props
}: AuthShellProps) {
  return (
    <AuthLayout
      {...props}
      back={back}
      logoHref={RUTAS.inicio}
      linkComponent={Link}
      markers={
        <>
          <MapRoute points={DEMO_ROUTE} delay={500} />
          <MapPin at={DEMO_START} status="user" delay={300} />
          {DEMO_STOPS.map((stop, i) => (
            <MapPin
              key={stop.nota}
              at={stop.at}
              status={stop.status}
              stop={i + 1}
              radar={i === 0}
              delay={1100 + i * 550}
              scale={1.15}
            />
          ))}
        </>
      }
    />
  );
}
