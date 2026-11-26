import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { validarEstrutura, verificarDuplicados, type Gravador, type Validacao } from "@/lib/importacao/comum";

const esquema = z.object({
  codigo: z.string().regex(/^M\d{3}$/, "Use o formato M000."),
  descricao: z.string().trim().min(1, "Informe a descrição."),
  tipo: z.enum(["materia_prima", "componente", "embalagem"]),
  unidade_medida: z.enum(["UN", "KG", "G", "M", "M2", "L"]),
  prazo_reposicao_dias: z.number().int().min(0).nullable().optional(),
});

type MaterialImportado = z.infer<typeof esquema>;

export async function validarMateriais(dados: unknown[]): Promise<Validacao<MaterialImportado>> {
  const { erros, validos } = validarEstrutura(dados, esquema, "codigo");
  verificarDuplicados(validos, (material) => material.codigo, "codigo", erros);

  const existentes = new Set((await prisma.material.findMany({ select: { codigo: true } })).map((m) => m.codigo));
  const registros = validos.map((registro) => registro.valor);
  const criar = registros.filter((material) => !existentes.has(material.codigo)).length;
  return { erros, registros, criar, atualizar: registros.length - criar };
}

export const gravarMateriais: Gravador<MaterialImportado> = async (tx, registros) => {
  for (const { codigo, prazo_reposicao_dias, ...resto } of registros) {
    const dados = { ...resto, prazo_reposicao_dias: prazo_reposicao_dias ?? null };
    await tx.material.upsert({ where: { codigo }, create: { codigo, ...dados }, update: dados });
  }
};
