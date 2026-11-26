"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { carregarBase, indexar } from "@/lib/consultas";
import { ErroNegocio, mensagemDeErro } from "@/lib/erros";
import { recursosDaOrdem } from "@/lib/dominio/ordens";
import { calcularTempo } from "@/lib/dominio/producao";
import type { ResultadoAcao } from "@/lib/tipos";

export async function alterarStatusRecurso(
  codigo: string,
  status: "disponivel" | "manutencao",
): Promise<ResultadoAcao> {
  try {
    if (status !== "disponivel" && status !== "manutencao") throw new ErroNegocio("Status inválido.");
    const base = await carregarBase();
    const recurso = base.recursos.find((item) => item.codigo === codigo);
    if (!recurso) throw new ErroNegocio("Recurso não encontrado.");
    if (recurso.status === status) throw new ErroNegocio("O recurso já está nesse status.");
    const indices = indexar(base);
    const emExecucao = base.ordens.filter(
      (ordem) =>
        ordem.status === "em_producao" &&
        calcularTempo(ordem.apontamentos).emExecucaoDesde &&
        recursosDaOrdem(ordem, indices).some((item) => item.codigo === codigo),
    );
    await prisma.$transaction(async (tx) => {
      await tx.recurso.update({ where: { codigo }, data: { status } });
      if (status === "manutencao") {
        for (const ordem of emExecucao) {
          await tx.apontamento.create({ data: { ordem: ordem.numero, tipo: "parada" } });
        }
      }
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}
