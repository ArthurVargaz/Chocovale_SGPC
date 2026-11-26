import type { Prisma } from "@prisma/client";
import { paraData } from "@/lib/datas";
import { ErroNegocio } from "@/lib/erros";
import { arredondar } from "@/lib/formato";
import { calcularNecessidades } from "@/lib/dominio/necessidade";
import { itensDaOrdem } from "@/lib/dominio/ordens";
import type { Indices } from "@/lib/consultas";
import type { OrdemInfo } from "@/lib/tipos";

type Transacao = Prisma.TransactionClient;

export async function reservarEstoque(
  tx: Transacao,
  ordem: string,
  necessidades: Map<string, number>,
  hoje: string,
): Promise<void> {
  for (const [material, quantidade] of necessidades) {
    const estoque = await tx.estoque.findUnique({ where: { material } });
    const livre = estoque ? estoque.quantidade_disponivel - estoque.quantidade_reservada : 0;
    if (!estoque || livre + 1e-6 < quantidade) {
      throw new ErroNegocio(`O saldo livre de ${material} mudou e não cobre mais a necessidade. Tente gerar a OP novamente.`);
    }
    await tx.estoque.update({
      where: { material },
      data: {
        quantidade_reservada: arredondar(estoque.quantidade_reservada + quantidade),
        data_atualizacao: paraData(hoje),
      },
    });
    await tx.movimentoEstoque.create({ data: { material, ordem, tipo: "reserva", quantidade } });
  }
}

export async function quantidadesDaOrdem(
  tx: Transacao,
  ordem: OrdemInfo,
  indices: Indices,
): Promise<Map<string, number>> {
  const movimentos = await tx.movimentoEstoque.findMany({ where: { ordem: ordem.numero } });
  if (!movimentos.some((movimento) => movimento.tipo === "reserva")) {
    return calcularNecessidades(itensDaOrdem(ordem), indices.produtos);
  }
  const saldo = new Map<string, number>();
  for (const movimento of movimentos) {
    const sinal = movimento.tipo === "reserva" ? 1 : -1;
    saldo.set(movimento.material, (saldo.get(movimento.material) ?? 0) + sinal * movimento.quantidade);
  }
  const quantidades = new Map<string, number>();
  for (const [material, quantidade] of saldo) {
    if (arredondar(quantidade) > 0) quantidades.set(material, arredondar(quantidade));
  }
  return quantidades;
}

export async function estornarReserva(
  tx: Transacao,
  ordem: string,
  quantidades: Map<string, number>,
  hoje: string,
): Promise<void> {
  for (const [material, quantidade] of quantidades) {
    const estoque = await tx.estoque.findUnique({ where: { material } });
    if (!estoque) continue;
    const estorno = Math.min(quantidade, estoque.quantidade_reservada);
    await tx.estoque.update({
      where: { material },
      data: {
        quantidade_reservada: arredondar(estoque.quantidade_reservada - estorno),
        data_atualizacao: paraData(hoje),
      },
    });
    await tx.movimentoEstoque.create({ data: { material, ordem, tipo: "estorno", quantidade: estorno } });
  }
}

export async function baixarEstoque(
  tx: Transacao,
  ordem: string,
  quantidades: Map<string, number>,
  hoje: string,
): Promise<void> {
  for (const [material, quantidade] of quantidades) {
    const estoque = await tx.estoque.findUnique({ where: { material } });
    if (!estoque || estoque.quantidade_disponivel + 1e-6 < quantidade) {
      throw new ErroNegocio(`Estoque físico de ${material} insuficiente para iniciar a produção.`);
    }
    await tx.estoque.update({
      where: { material },
      data: {
        quantidade_disponivel: arredondar(Math.max(0, estoque.quantidade_disponivel - quantidade)),
        quantidade_reservada: arredondar(Math.max(0, estoque.quantidade_reservada - quantidade)),
        data_atualizacao: paraData(hoje),
      },
    });
    await tx.movimentoEstoque.create({ data: { material, ordem, tipo: "baixa", quantidade } });
  }
}
