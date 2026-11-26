import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { paraData } from "@/lib/datas";
import {
  campoData,
  validarEstrutura,
  verificarDuplicados,
  type Gravador,
  type Validacao,
} from "@/lib/importacao/comum";

const esquema = z.object({
  material: z.string().regex(/^M\d{3}$/, "Use o formato M000."),
  quantidade_disponivel: z.number().min(0),
  quantidade_reservada: z.number().min(0),
  estoque_minimo: z.number().min(0),
  data_atualizacao: campoData,
});

type EstoqueImportado = z.infer<typeof esquema>;

export async function validarEstoque(dados: unknown[]): Promise<Validacao<EstoqueImportado>> {
  const { erros, validos } = validarEstrutura(dados, esquema, "material");
  verificarDuplicados(validos, (estoque) => estoque.material, "material", erros);

  const [materiais, estoques] = await Promise.all([
    prisma.material.findMany({ select: { codigo: true } }),
    prisma.estoque.findMany({ select: { material: true } }),
  ]);
  const codigosMateriais = new Set(materiais.map((material) => material.codigo));
  const comEstoque = new Set(estoques.map((estoque) => estoque.material));

  for (const { rotulo, valor } of validos) {
    if (!codigosMateriais.has(valor.material)) erros.push(`${rotulo}: material inexistente. Importe os materiais antes.`);
    if (valor.quantidade_reservada > valor.quantidade_disponivel) {
      erros.push(`${rotulo}: a quantidade reservada não pode ser maior que a disponível.`);
    }
  }

  const registros = validos.map((registro) => registro.valor);
  const criar = registros.filter((estoque) => !comEstoque.has(estoque.material)).length;
  return { erros, registros, criar, atualizar: registros.length - criar };
}

export const gravarEstoque: Gravador<EstoqueImportado> = async (tx, registros) => {
  for (const { material, data_atualizacao, ...quantidades } of registros) {
    const dados = { ...quantidades, data_atualizacao: paraData(data_atualizacao) };
    await tx.estoque.upsert({ where: { material }, create: { material, ...dados }, update: dados });
    await tx.movimentoEstoque.create({
      data: { material, tipo: "importacao", quantidade: quantidades.quantidade_disponivel },
    });
  }
};
