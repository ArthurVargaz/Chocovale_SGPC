import type { Metadata } from "next";
import { CartoesRecursos } from "@/app/recursos/cartoes-recursos";
import { carregarBase } from "@/lib/consultas";
import { montarRecursos } from "@/lib/paineis";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Recursos" };

export default async function PaginaRecursos() {
  return <CartoesRecursos recursos={montarRecursos(await carregarBase())} />;
}
