import { EmptyState } from "@abasto/ui";

export function AccountPreferencesPanel() {
  return (
    <section className="rounded-2xl bg-surface-container-lowest shadow-card-sm">
      <EmptyState
        illustration="safe"
        title="Preferencias de cuenta no disponibles"
        description="Las notificaciones y preferencias sincronizadas requieren soporte del servicio de cuenta. No guardaremos opciones que todavía no se aplican."
        compact
      />
    </section>
  );
}
