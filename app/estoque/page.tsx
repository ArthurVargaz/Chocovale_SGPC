import type { Metadata } from "next";
import { TabelaEstoque } from "@/app/estoque/tabela-estoque";
import { carregarBase } from "@/lib/consultas";
import { montarEstoque } from "@/lib/paineis";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Estoque" };

export default async function PaginaEstoque() {
  return <TabelaEstoque materiais={montarEstoque(await carregarBase())} />;
}
