import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { STATUS_ABERTOS } from "@/lib/dominio/ordens";
import { LINHAS } from "@/lib/rotulos";
import { validarEstrutura, verificarDuplicados, type Gravador, type Validacao } from "@/lib/importacao/comum";

const esquema = z.object({
  codigo: z.string().regex(/^P\d{3}$/, "Use o formato P000."),
  descricao: z.string().trim().min(1, "Informe a descrição."),
  unidade_medida: z.enum(["UN", "CJ", "KG", "M", "L"]),
  lote_minimo: z.number().int().min(1),
  ativo: z.boolean(),
  roteiro: z
    .array(
      z.object({
        sequencia: z.number().int().min(1),
        recurso: z.string().regex(/^R\d{2}$/, "Use o formato R00."),
        tempo_unitario_min: z.number().gt(0),
      }),
    )
    .min(1, "Informe ao menos uma etapa no roteiro."),
});

type ProdutoImportado = z.infer<typeof esquema>;

export async function validarProdutos(dados: unknown[]): Promise<Validacao<ProdutoImportado>> {
  const { erros, validos } = validarEstrutura(dados, esquema, "codigo");
  verificarDuplicados(validos, (produto) => produto.codigo, "codigo", erros);

  const [recursos, existentes, itensAbertos] = await Promise.all([
    prisma.recurso.findMany({ select: { codigo: true, linha: true } }),
    prisma.produto.findMany({ select: { codigo: true } }),
    prisma.itemOrdem.findMany({
      where: { ordemRef: { status: { in: STATUS_ABERTOS } } },
      select: { produto: true, ordem: true, ordemRef: { select: { linha: true } } },
    }),
  ]);
  const linhaDoRecurso = new Map(recursos.map((recurso) => [recurso.codigo, recurso.linha]));
  const codigosExistentes = new Set(existentes.map((produto) => produto.codigo));

  for (const { rotulo, valor } of validos) {
    const sequencias = valor.roteiro.map((etapa) => etapa.sequencia);
    if (new Set(sequencias).size !== sequencias.length) erros.push(`${rotulo}: sequência repetida no roteiro.`);
    const ausentes = valor.roteiro.filter((etapa) => !linhaDoRecurso.has(etapa.recurso)).map((etapa) => etapa.recurso);
    if (ausentes.length > 0) {
      erros.push(`${rotulo}: recurso inexistente no roteiro (${ausentes.join(", ")}). Importe os recursos antes.`);
      continue;
    }
    const linhas = new Set(valor.roteiro.map((etapa) => linhaDoRecurso.get(etapa.recurso)!));
    if (linhas.size > 1) {
      erros.push(`${rotulo}: o roteiro mistura recursos da Linha Regular e da Linha Natal.`);
      continue;
    }
    const linha = [...linhas][0];
    const aberto = itensAbertos.find((item) => item.produto === valor.codigo && item.ordemRef.linha !== linha);
    if (aberto) {
      erros.push(`${rotulo}: o produto está na ${aberto.ordem} em aberto; não é possível mudá-lo para a ${LINHAS[linha]}.`);
    }
  }

  const registros = validos.map((registro) => registro.valor);
  const criar = registros.filter((produto) => !codigosExistentes.has(produto.codigo)).length;
  return { erros, registros, criar, atualizar: registros.length - criar };
}

export const gravarProdutos: Gravador<ProdutoImportado> = async (tx, registros) => {
  for (const { codigo, roteiro, ...dados } of registros) {
    await tx.produto.upsert({ where: { codigo }, create: { codigo, ...dados }, update: dados });
    await tx.etapaRoteiro.deleteMany({ where: { produto: codigo } });
    await tx.etapaRoteiro.createMany({ data: roteiro.map((etapa) => ({ produto: codigo, ...etapa })) });
  }
};
