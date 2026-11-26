import type { Prisma } from "@prisma/client";
import { paraData } from "@/lib/datas";
import { alocarMaquina } from "@/lib/dominio/capacidade";
import { maquinasOrdenadas, ordensNaMaquina, renumerarSequencias, STATUS_ABERTOS } from "@/lib/dominio/ordens";
import type { Indices } from "@/lib/consultas";
import type { OrdemInfo } from "@/lib/tipos";

export async function gravarProgramacao(
  tx: Prisma.TransactionClient,
  originais: OrdemInfo[],
  atualizadas: OrdemInfo[],
  indices: Indices,
): Promise<void> {
  const finais = new Map(atualizadas.map((ordem) => [ordem.numero, { ...ordem }]));

  for (const maquina of maquinasOrdenadas(indices.recursos.values())) {
    const { alocacoes } = alocarMaquina(ordensNaMaquina(atualizadas, maquina.codigo, indices));
    for (const ordem of finais.values()) {
      if (ordem.maquina !== maquina.codigo) continue;
      if (ordem.status === "liberada" || ordem.status === "em_producao") {
        ordem.data_fim_prevista = alocacoes.get(ordem.numero) ?? ordem.data_inicio_prevista;
      }
    }
  }
  for (const ordem of finais.values()) {
    if (ordem.status === "planejada") ordem.data_fim_prevista = ordem.data_inicio_prevista;
  }

  const sequencias = renumerarSequencias([...finais.values()].filter((ordem) => STATUS_ABERTOS.includes(ordem.status)));
  for (const [numero, sequencia] of sequencias) finais.get(numero)!.sequencia_programacao = sequencia;

  const porNumero = new Map(originais.map((ordem) => [ordem.numero, ordem]));
  for (const ordem of finais.values()) {
    const original = porNumero.get(ordem.numero);
    if (
      original &&
      original.status === ordem.status &&
      original.maquina === ordem.maquina &&
      original.data_inicio_prevista === ordem.data_inicio_prevista &&
      original.data_fim_prevista === ordem.data_fim_prevista &&
      original.sequencia_programacao === ordem.sequencia_programacao
    ) {
      continue;
    }
    await tx.ordem.update({
      where: { numero: ordem.numero },
      data: {
        status: ordem.status,
        maquina: ordem.maquina,
        data_inicio_prevista: paraData(ordem.data_inicio_prevista),
        data_fim_prevista: paraData(ordem.data_fim_prevista),
        sequencia_programacao: ordem.sequencia_programacao,
      },
    });
  }
}
