import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { validarEstrutura, verificarDuplicados, type Gravador, type Validacao } from "@/lib/importacao/comum";

const esquema = z.object({
  produto: z.string().regex(/^P\d{3}$/, "Use o formato P000."),
  componentes: z
    .array(
      z.object({
        material: z.string().regex(/^M\d{3}$/, "Use o formato M000."),
        quantidade: z.number().gt(0),
        perda_percentual: z.number().min(0).max(100).nullable().optional(),
      }),
    )
    .min(1, "Informe ao menos um componente."),
});

type EstruturaImportada = z.infer<typeof esquema>;

export async function validarEstruturas(dados: unknown[]): Promise<Validacao<EstruturaImportada>> {
  const { erros, validos } = validarEstrutura(dados, esquema, "produto");
  verificarDuplicados(validos, (estrutura) => estrutura.produto, "produto", erros);

  const [produtos, materiais] = await Promise.all([
    prisma.produto.findMany({ select: { codigo: true, _count: { select: { componentes: true } } } }),
    prisma.material.findMany({ select: { codigo: true } }),
  ]);
  const componentesPorProduto = new Map(produtos.map((produto) => [produto.codigo, produto._count.componentes]));
  const codigosMateriais = new Set(materiais.map((material) => material.codigo));

  for (const { rotulo, valor } of validos) {
    if (!componentesPorProduto.has(valor.produto)) {
      erros.push(`${rotulo}: produto inexistente. Importe os produtos antes.`);
    }
    const codigos = valor.componentes.map((componente) => componente.material);
    if (new Set(codigos).size !== codigos.length) erros.push(`${rotulo}: material repetido nos componentes.`);
    const ausentes = codigos.filter((codigo) => !codigosMateriais.has(codigo));
    if (ausentes.length > 0) {
      erros.push(`${rotulo}: material inexistente (${ausentes.join(", ")}). Importe os materiais antes.`);
    }
  }

  const registros = validos.map((registro) => registro.valor);
  const criar = registros.filter((estrutura) => !componentesPorProduto.get(estrutura.produto)).length;
  return { erros, registros, criar, atualizar: registros.length - criar };
}

export const gravarEstruturas: Gravador<EstruturaImportada> = async (tx, registros) => {
  for (const { produto, componentes } of registros) {
    await tx.componente.deleteMany({ where: { produto } });
    await tx.componente.createMany({
      data: componentes.map((componente) => ({
        produto,
        material: componente.material,
        quantidade: componente.quantidade,
        perda_percentual: componente.perda_percentual ?? null,
      })),
    });
  }
};
