import { Alert } from "@abasto/ui";

export function MedicalDisclaimer() {
  return (
    <Alert
      tone="info"
      icon="clinical_notes"
      description="La información es orientativa y no sustituye la evaluación ni las indicaciones de un profesional de la salud."
    />
  );
}
