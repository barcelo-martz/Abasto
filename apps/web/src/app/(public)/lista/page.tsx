import { ListPage } from "@/features/medicine-list";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mi lista" };

export default function ListaPage() {
  return <ListPage />;
}
