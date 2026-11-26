import type { Metadata } from "next";
import { QuadroOrdens } from "@/app/ordens/quadro-ordens";
import { carregarBase } from "@/lib/consultas";
import { montarOrdens } from "@/lib/paineis";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ordens de Produção" };

export default async function PaginaOrdens() {
  return <QuadroOrdens {...montarOrdens(await carregarBase())} />;
}
