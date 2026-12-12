import { Alert, Icon } from "@abasto/ui";

interface AccountProfilePanelProps {
  name: string;
  email: string;
  role: string;
}

export function AccountProfilePanel({ name, email, role }: AccountProfilePanelProps) {
  return (
    <section className="flex flex-col gap-space-lg rounded-2xl bg-surface-container-lowest p-space-lg shadow-card-sm md:p-space-xl">
      <div className="flex items-center gap-space-sm">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container-low text-primary">
          <Icon name="badge" size={20} />
        </span>
        <div>
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Datos de la cuenta</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Información asociada a tu sesión de Abasto
          </p>
        </div>
      </div>

      <dl className="grid gap-space-md md:grid-cols-2">
        <AccountField icon="person" label="Nombre completo" value={name} />
        <AccountField icon="mail" label="Correo electrónico" value={email} />
        <AccountField icon="verified_user" label="Tipo de cuenta" value={role} />
      </dl>

      <Alert
        tone="info"
        icon="info"
        description="Los datos se muestran desde la sesión autenticada. La API actual no ofrece una operación para editarlos desde esta pantalla."
      />
    </section>
  );
}

function AccountField({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-start gap-space-sm rounded-xl bg-surface-container-low p-space-md">
      <Icon name={icon} size={20} className="mt-0.5 shrink-0 text-secondary" />
      <div className="min-w-0">
        <dt className="font-label-sm text-label-sm text-on-surface-variant">{label}</dt>
        <dd className="mt-1 break-words font-body-md text-body-md font-medium text-on-surface">
          {value || "No disponible"}
        </dd>
      </div>
    </div>
  );
}
