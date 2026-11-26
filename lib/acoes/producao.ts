"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { carregarBase, indexar, type Indices } from "@/lib/consultas";
import { paraData } from "@/lib/datas";
import { ErroNegocio, mensagemDeErro } from "@/lib/erros";
import { baixarEstoque, quantidadesDaOrdem } from "@/lib/estoque";
import { recursosDaOrdem } from "@/lib/dominio/ordens";
import { calcularTempo, situacaoDaMaquina } from "@/lib/dominio/producao";
import { formatarHoras } from "@/lib/formato";
import { STATUS_RECURSO } from "@/lib/rotulos";
import type { Base, OrdemInfo, ResultadoAcao } from "@/lib/tipos";

const OPCOES_TRANSACAO = { timeout: 30_000, maxWait: 10_000 };

function recursosIndisponiveis(ordem: OrdemInfo, base: Base, indices: Indices): string[] {
  const problemas = recursosDaOrdem(ordem, indices)
    .filter((recurso) => recurso.status !== "disponivel")
    .map((recurso) => `${recurso.codigo} · ${recurso.descricao} (${STATUS_RECURSO[recurso.status].toLowerCase()})`);
  const maquina = ordem.maquina ? indices.recursos.get(ordem.maquina) : undefined;
  if (!maquina) {
    problemas.push("a OP não está programada em uma máquina");
  } else {
    const situacao = situacaoDaMaquina(base.ordens, maquina, Date.now());
    if (situacao.esgotadaHoje) {
      problemas.push(
        `a máquina ${maquina.codigo} já usou as ${formatarHoras(situacao.capacidadeMs)} de capacidade de hoje; a produção continua no próximo dia`,
      );
    }
  }
  return problemas;
}

async function carregarOrdem(numero: string) {
  const base = await carregarBase();
  const indices = indexar(base);
  const ordem = base.ordens.find((item) => item.numero === numero);
  if (!ordem) throw new ErroNegocio("OP não encontrada.");
  return { base, indices, ordem };
}

export async function iniciarProducao(numero: string): Promise<ResultadoAcao> {
  try {
    const { base, indices, ordem } = await carregarOrdem(numero);
    if (ordem.status !== "liberada") throw new ErroNegocio("Só OPs programadas no quadro podem ser iniciadas.");
    const emProducao = base.ordens.find((item) => item.maquina === ordem.maquina && item.status === "em_producao");
    if (emProducao) throw new ErroNegocio(`A ${emProducao.numero} já está em produção na máquina ${ordem.maquina}.`);
    const indisponiveis = recursosIndisponiveis(ordem, base, indices);
    if (indisponiveis.length > 0) {
      throw new ErroNegocio(`Não é possível iniciar: ${indisponiveis.join(", ")}.`);
    }

    await prisma.$transaction(async (tx) => {
      await baixarEstoque(tx, numero, await quantidadesDaOrdem(tx, ordem, indices), base.hoje);
      await tx.ordem.update({ where: { numero }, data: { status: "em_producao" } });
      await tx.apontamento.create({ data: { ordem: numero, tipo: "inicio" } });
      await tx.pedido.updateMany({
        where: { numero: { in: ordem.pedidos }, status: "pendente" },
        data: { status: "em_producao" },
      });
    }, OPCOES_TRANSACAO);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}

export async function registrarParada(numero: string): Promise<ResultadoAcao> {
  try {
    const { ordem } = await carregarOrdem(numero);
    if (ordem.status !== "em_producao") throw new ErroNegocio("A OP não está em produção.");
    if (!calcularTempo(ordem.apontamentos).emExecucaoDesde) throw new ErroNegocio("A linha já está parada.");
    await prisma.apontamento.create({ data: { ordem: numero, tipo: "parada" } });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}

export async function retomarProducao(numero: string): Promise<ResultadoAcao> {
  try {
    const { base, indices, ordem } = await carregarOrdem(numero);
    if (ordem.status !== "em_producao") throw new ErroNegocio("A OP não está em produção.");
    if (calcularTempo(ordem.apontamentos).emExecucaoDesde) throw new ErroNegocio("A linha já está em execução.");
    const indisponiveis = recursosIndisponiveis(ordem, base, indices);
    if (indisponiveis.length > 0) {
      throw new ErroNegocio(`Não é possível retomar: ${indisponiveis.join(", ")}.`);
    }
    await prisma.apontamento.create({ data: { ordem: numero, tipo: "retomada" } });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}

export async function concluirProducao(numero: string): Promise<ResultadoAcao> {
  try {
    const { base, ordem } = await carregarOrdem(numero);
    if (ordem.status !== "em_producao") throw new ErroNegocio("Só OPs em produção podem ser concluídas.");

    await prisma.$transaction(async (tx) => {
      await tx.apontamento.create({ data: { ordem: numero, tipo: "conclusao" } });
      for (const item of ordem.itens) {
        await tx.itemOrdem.update({
          where: { ordem_produto: { ordem: numero, produto: item.produto } },
          data: { quantidade_produzida: item.quantidade_planejada },
        });
      }
      await tx.ordem.update({
        where: { numero },
        data: {
          status: "concluida",
          quantidade_produzida: ordem.quantidade_planejada,
          data_conclusao: paraData(base.hoje),
        },
      });
      await tx.pedido.updateMany({
        where: { numero: { in: ordem.pedidos }, status: { in: ["pendente", "em_producao"] } },
        data: { status: "atendido" },
      });
    }, OPCOES_TRANSACAO);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}
