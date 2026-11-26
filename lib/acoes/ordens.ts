"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { carregarBase, indexar } from "@/lib/consultas";
import { ehDiaUtil, formatarData, isoValido } from "@/lib/datas";
import { ErroNegocio, mensagemDeErro } from "@/lib/erros";
import { estornarReserva, quantidadesDaOrdem } from "@/lib/estoque";
import { gravarProgramacao } from "@/lib/programacao";
import { alocarMaquina, diaTemCapacidade } from "@/lib/dominio/capacidade";
import { ordensNaMaquina } from "@/lib/dominio/ordens";
import { LINHAS, STATUS_RECURSO } from "@/lib/rotulos";
import type { ResultadoAcao } from "@/lib/tipos";

export async function programarOrdem(numero: string, codigoMaquina: string, dia: string): Promise<ResultadoAcao> {
  try {
    const base = await carregarBase();
    const indices = indexar(base);
    const ordem = base.ordens.find((item) => item.numero === numero);
    if (!ordem) throw new ErroNegocio("OP não encontrada.");
    if (ordem.status !== "planejada" && ordem.status !== "liberada") {
      throw new ErroNegocio("Só OPs a programar ou programadas podem ser movidas no quadro.");
    }
    const maquina = indices.recursos.get(codigoMaquina);
    if (!maquina || maquina.tipo !== "maquina") throw new ErroNegocio("Máquina não encontrada.");
    if (maquina.linha !== ordem.linha) {
      throw new ErroNegocio(`A ${ordem.numero} pertence à ${LINHAS[ordem.linha]}; a máquina ${maquina.codigo} é da ${LINHAS[maquina.linha]}.`);
    }
    if (maquina.status !== "disponivel") {
      throw new ErroNegocio(
        `A máquina ${maquina.codigo} · ${maquina.descricao} está ${STATUS_RECURSO[maquina.status].toLowerCase()}.`,
      );
    }
    if (!isoValido(dia) || !ehDiaUtil(dia)) throw new ErroNegocio("Escolha um dia útil do quadro.");
    if (dia < base.hoje) throw new ErroNegocio("Não é possível programar uma OP em data passada.");

    const outras = ordensNaMaquina(base.ordens, maquina.codigo, indices).filter((item) => item.numero !== numero);
    if (!diaTemCapacidade(alocarMaquina(outras).ocupacao, dia)) {
      throw new ErroNegocio(`A máquina ${maquina.codigo} não tem capacidade livre em ${formatarData(dia)}.`);
    }

    const atualizadas = base.ordens.map((item) =>
      item.numero === numero
        ? {
            ...item,
            status: "liberada" as const,
            maquina: maquina.codigo,
            data_inicio_prevista: dia,
            sequencia_programacao: Number.MAX_SAFE_INTEGER,
          }
        : item,
    );
    await prisma.$transaction((tx) => gravarProgramacao(tx, base.ordens, atualizadas, indices), {
      timeout: 30_000,
      maxWait: 10_000,
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}

export async function desprogramarOrdem(numero: string): Promise<ResultadoAcao> {
  try {
    const base = await carregarBase();
    const indices = indexar(base);
    const ordem = base.ordens.find((item) => item.numero === numero);
    if (!ordem) throw new ErroNegocio("OP não encontrada.");
    if (ordem.status !== "liberada") throw new ErroNegocio("Só OPs programadas podem voltar para \"A programar\".");

    const atualizadas = base.ordens.map((item) =>
      item.numero === numero
        ? {
            ...item,
            status: "planejada" as const,
            maquina: null,
            data_inicio_prevista: item.data_emissao,
            sequencia_programacao: Number.MAX_SAFE_INTEGER,
          }
        : item,
    );
    await prisma.$transaction((tx) => gravarProgramacao(tx, base.ordens, atualizadas, indices), {
      timeout: 30_000,
      maxWait: 10_000,
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}

export async function cancelarOrdem(numero: string): Promise<ResultadoAcao> {
  try {
    const base = await carregarBase();
    const indices = indexar(base);
    const ordem = base.ordens.find((item) => item.numero === numero);
    if (!ordem) throw new ErroNegocio("OP não encontrada.");
    if (ordem.status !== "planejada" && ordem.status !== "liberada") {
      throw new ErroNegocio("Só é possível cancelar OPs que ainda não iniciaram a produção.");
    }

    const atualizadas = base.ordens.map((item) =>
      item.numero === numero ? { ...item, status: "cancelada" as const } : item,
    );
    await prisma.$transaction(
      async (tx) => {
        await estornarReserva(tx, numero, await quantidadesDaOrdem(tx, ordem, indices), base.hoje);
        await tx.ordem.update({
          where: { numero },
          data: { observacao: ordem.observacao ?? `Cancelada em ${formatarData(base.hoje)}.` },
        });
        await gravarProgramacao(tx, base.ordens, atualizadas, indices);
      },
      { timeout: 30_000, maxWait: 10_000 },
    );
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}
