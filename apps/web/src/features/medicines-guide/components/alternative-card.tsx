import { RUTAS } from "@/config/routes";
import type { AlternativaProductoDto, FormaFarmaceutica } from "@abasto/contracts";
import { Icon, MedicineCard } from "@abasto/ui";
import Link from "next/link";

export const FORMA_FARMACEUTICA: Record<FormaFarmaceutica, string> = {
  TABLETA: "Tableta",
  CAPSULA: "Cápsula",
  JARABE: "Jarabe",
  SUSPENSION: "Suspensión",
  SOLUCION: "Solución",
  INYECTABLE: "Inyectable",
  CREMA: "Crema",
  UNGUENTO: "Ungüento",
  GOTAS: "Gotas",
  INHALADOR: "Inhalador",
  SUPOSITORIO: "Supositorio",
  PARCHE: "Parche",
  OTRA: "Otra",
};

const enFarmacias = (cuantas: number) =>
  cuantas === 1 ? "En 1 farmacia" : `En ${cuantas} farmacias`;

/** Un sustituto que hay en alguna farmacia, con lo que lo diferencia del medicamento buscado. */
export function AlternativeCard({ alternativa }: { alternativa: AlternativaProductoDto }) {
  const detalles = [
    alternativa.formaFarmaceutica && {
      label: "Forma",
      value: FORMA_FARMACEUTICA[alternativa.formaFarmaceutica],
    },
    alternativa.principiosActivos.length > 0 && {
      label: "Principio activo",
      value: alternativa.principiosActivos.join(", "),
    },
    alternativa.validada && {
      label: "Validada",
      value: alternativa.motivo ?? "Sustituto revisado por un profesional",
    },
  ].filter((detalle) => detalle !== false && detalle !== null && detalle !== undefined);

  return (
    <MedicineCard
      variant="available"
      name={alternativa.nombre}
      presentation={
        [alternativa.concentracion, alternativa.presentacion].filter(Boolean).join(" · ") ||
        alternativa.codigo
      }
      code={alternativa.codigo}
      availabilityLabel={enFarmacias(alternativa.farmaciasConExistencia)}
      details={detalles}
      ctaHref={RUTAS.guiaDetalle(alternativa.id)}
      ctaLabel="Ver dónde hay"
      linkComponent={Link}
    />
  );
}

/** Siempre junto a las alternativas: cambiar de medicamento no es una decisión que deba tomarse solo. */
export function AlternativesWarning() {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-xl bg-warning-container/60 p-3.5 text-on-warning-container"
    >
      <Icon name="clinical_notes" size={20} className="mt-0.5 shrink-0" />
      <p className="font-body-sm text-body-sm leading-relaxed">
        Antes de cambiar de medicamento, consulta a tu médico o a tu farmacéutico: la dosis y la
        forma de tomarlo pueden ser distintas. Esta información no sustituye la orientación de un
        profesional de la salud.
      </p>
    </div>
  );
}
