import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { STATUS_ABERTOS } from "@/lib/dominio/ordens";
import { LINHAS } from "@/lib/rotulos";
import { validarEstrutura, verificarDuplicados, type Gravador, type Validacao } from "@/lib/importacao/comum";

const esquema = z.object({
  codigo: z.string().regex(/^R\d{2}$/, "Use o formato R00."),
  descricao: z.string().trim().min(1, "Informe a descrição."),
  tipo: z.enum(["maquina", "posto_manual", "equipe"]),
  capacidade_horas_dia: z.number().gt(0).lte(24),
  status: z.enum(["disponivel", "manutencao", "inativo"]),
  linha: z.enum(["regular", "natal"]),
});

type RecursoImportado = z.infer<typeof esquema>;

export async function validarRecursos(dados: unknown[]): Promise<Validacao<RecursoImportado>> {
  const { erros, validos } = validarEstrutura(dados, esquema, "codigo");
  verificarDuplicados(validos, (recurso) => recurso.codigo, "codigo", erros);

  const existentes = new Map(
    (
      await prisma.recurso.findMany({
        select: {
          codigo: true,
          tipo: true,
          linha: true,
          etapas: { select: { produto: true }, take: 1 },
          ordens: { select: { numero: true }, where: { status: { in: STATUS_ABERTOS } }, take: 1 },
        },
      })
    ).map((recurso) => [recurso.codigo, recurso]),
  );
  for (const { rotulo, valor } of validos) {
    const existente = existentes.get(valor.codigo);
    if (existente && existente.linha !== valor.linha && existente.etapas.length > 0) {
      erros.push(
        `${rotulo}: o recurso é usado no roteiro do produto ${existente.etapas[0].produto}; não é possível mudar a linha.`,
      );
    }
    if (existente && existente.ordens.length > 0 && (existente.linha !== valor.linha || valor.tipo !== "maquina")) {
      erros.push(
        `${rotulo}: a máquina tem a ${existente.ordens[0].numero} em aberto na ${LINHAS[existente.linha]}; não é possível mudar a linha nem o tipo.`,
      );
    }
  }

  const registros = validos.map((registro) => registro.valor);
  const criar = registros.filter((recurso) => !existentes.has(recurso.codigo)).length;
  return { erros, registros, criar, atualizar: registros.length - criar };
}

export const gravarRecursos: Gravador<RecursoImportado> = async (tx, registros) => {
  for (const { codigo, ...dados } of registros) {
    await tx.recurso.upsert({ where: { codigo }, create: { codigo, ...dados }, update: dados });
  }
};
