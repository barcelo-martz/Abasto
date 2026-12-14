/** Se vuelve a montar en cada navegación: da una entrada suave a la página. */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-7xl animate-rise">{children}</div>;
}
