import type { Metadata } from "next";
import { TabelaPedidos } from "@/app/pedidos/tabela-pedidos";
import { carregarBase } from "@/lib/consultas";
import { montarPedidos } from "@/lib/paineis";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pedidos" };

export default async function PaginaPedidos() {
  const { pedidos, produtos } = montarPedidos(await carregarBase());
  return <TabelaPedidos pedidos={pedidos} produtos={produtos} />;
}
