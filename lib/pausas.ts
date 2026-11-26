import { prisma } from "@/lib/prisma";
import { situacaoDaMaquina } from "@/lib/dominio/producao";
import type { Base } from "@/lib/tipos";

export async function aplicarPausasAutomaticas(base: Base): Promise<void> {
  const agora = Date.now();
  for (const maquina of base.recursos.filter((recurso) => recurso.tipo === "maquina")) {
    const { emExecucao, limite } = situacaoDaMaquina(base.ordens, maquina, agora);
    if (!emExecucao || limite === null || limite > agora) continue;
    const dataHora = new Date(limite);
    await prisma.apontamento.create({ data: { ordem: emExecucao.numero, tipo: "parada", data_hora: dataHora } });
    emExecucao.apontamentos.push({ tipo: "parada", data_hora: dataHora.toISOString() });
  }
}
