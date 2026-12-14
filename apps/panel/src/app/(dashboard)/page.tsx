import { Spinner } from "@abasto/ui";

/** El layout redirige al área de cada rol. */
export default function InicioPage() {
  return (
    <div className="flex justify-center py-space-3xl">
      <Spinner label="Abriendo tu área" />
    </div>
  );
}
