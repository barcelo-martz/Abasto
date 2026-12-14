import { CORREO_SOPORTE } from "@/config/contact";
import { RUTAS } from "@/config/routes";
import { PortalFooter, type FooterColumn } from "@abasto/ui";
import Link from "next/link";

const COLUMNAS: FooterColumn[] = [
  {
    title: "Consultar",
    links: [
      { label: "Buscar medicamentos", href: RUTAS.buscar },
      { label: "Directorio de farmacias", href: RUTAS.farmacias },
      { label: "Guía de medicamentos", href: RUTAS.guia },
      { label: "Leer una receta", href: RUTAS.receta },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Política de privacidad", href: RUTAS.privacidad },
      { label: "Términos de uso", href: RUTAS.terminos },
    ],
  },
  {
    title: "Marco normativo",
    links: [
      { label: "Resolución Ministerial 23/2023" },
      { label: "Control de Suministros CECMED" },
      { label: "Reglamento Farmacéutico Nacional" },
    ],
  },
];

export function Footer() {
  return <PortalFooter columns={COLUMNAS} contactEmail={CORREO_SOPORTE} linkComponent={Link} />;
}
