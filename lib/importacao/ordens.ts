import { z } from "zod";
import type { Linha } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { carregarBase, indexar } from "@/lib/consultas";
import { paraData } from "@/lib/datas";
import { maquinaPadrao, proximoNumeroOrdem, STATUS_ABERTOS, STATUS_NO_QUADRO } from "@/lib/dominio/ordens";
import { gravarProgramacao } from "@/lib/programacao";
import { LINHAS } from "@/lib/rotulos";
import {
  campoData,
  validarEstrutura,
  verificarDuplicados,
  type Gravador,
  type Validacao,
} from "@/lib/importacao/comum";

const codigoProduto = z.string().regex(/^P\d{3}$/, "Use o formato P000.");
const numeroPedido = z.string().regex(/^PED-\d{4}$/, "Use o formato PED-0000.");

const esquemaItem = z.object({
  produto: codigoProduto,
  quantidade_planejada: z.number().int().gt(0),
  quantidade_produzida: z.number().int().min(0),
});

const esquema = z.object({
  numero: z.string().regex(/^OP-\d{4}$/, "Use o formato OP-0000."),
  produto: codigoProduto,
  pedido: numeroPedido.nullable().optional(),
  prioridade: z.enum(["alta", "normal", "baixa"]),
  sequencia_programacao: z.number().int().min(1),
  quantidade_planejada: z.number().int().gt(0),
  quantidade_produzida: z.number().int().min(0),
  data_emissao: campoData,
  data_inicio_prevista: campoData,
  data_fim_prevista: campoData,
  data_conclusao: campoData.nullable().optional(),
  status: z.enum(["planejada", "liberada", "em_producao", "concluida", "cancelada"]),
  observacao: z.string().nullable().optional(),
  linha: z.enum(["regular", "natal"]).optional(),
  maquina: z.string().regex(/^R\d{2}$/, "Use o formato R00.").nullable().optional(),
  pedidos: z.array(numeroPedido).optional(),
  itens: z.array(esquemaItem).min(1, "Informe ao menos um item.").optional(),
});

type ItemImportado = z.infer<typeof esquemaItem>;

type OrdemImportada = Omit<
  z.infer<typeof esquema>,
  "pedido" | "data_conclusao" | "observacao" | "linha" | "maquina" | "pedidos" | "itens"
> & {
  pedido: string | null;
  data_conclusao: string | null;
  observacao: string | null;
  linha: Linha;
  maquina: string | null;
  pedidos: string[];
  itens: ItemImportado[];
};

export async function validarOrdens(dados: unknown[]): Promise<Validacao<OrdemImportada>> {
  const { erros, validos } = validarEstrutura(dados, esquema, "numero");
  verificarDuplicados(validos, (ordem) => ordem.numero, "numero", erros);

  const [produtos, pedidos, existentes, recursos] = await Promise.all([
    prisma.produto.findMany({
      select: {
        codigo: true,
        lote_minimo: true,
        roteiro: { select: { recursoRef: { select: { linha: true } } }, orderBy: { sequencia: "asc" }, take: 1 },
      },
    }),
    prisma.pedido.findMany({ select: { numero: true, produto: true } }),
    prisma.ordem.findMany({ select: { numero: true, status: true, sequencia_programacao: true, pedidos: true } }),
    prisma.recurso.findMany({
      select: { codigo: true, descricao: true, tipo: true, capacidade_horas_dia: true, status: true, linha: true },
    }),
  ]);
  const recursosPorCodigo = new Map(recursos.map((recurso) => [recurso.codigo, recurso]));
  const produtosPorCodigo = new Map(
    produtos.map((produto) => [
      produto.codigo,
      { lote_minimo: produto.lote_minimo, linha: produto.roteiro[0]?.recursoRef.linha ?? null },
    ]),
  );
  const produtoDoPedido = new Map(pedidos.map((pedido) => [pedido.numero, pedido.produto]));

  const registros: { rotulo: string; ordem: OrdemImportada }[] = [];
  for (const { rotulo, valor } of validos) {
    const itens = valor.itens ?? [
      {
        produto: valor.produto,
        quantidade_planejada: valor.quantidade_planejada,
        quantidade_produzida: valor.quantidade_produzida,
      },
    ];
    const pedido = valor.pedido ?? null;
    const listaPedidos = valor.pedidos ?? (pedido ? [pedido] : []);
    const errosAntes = erros.length;

    if ((pedido === null) !== (listaPedidos.length === 0) || (pedido !== null && listaPedidos[0] !== pedido)) {
      erros.push(`${rotulo}: "pedido" deve ser o primeiro número de "pedidos" (ou null quando "pedidos" estiver vazio).`);
    }
    if (new Set(listaPedidos).size !== listaPedidos.length) erros.push(`${rotulo}: pedido repetido em "pedidos".`);
    if (valor.data_inicio_prevista < valor.data_emissao) {
      erros.push(`${rotulo}: data_inicio_prevista não pode ser anterior a data_emissao.`);
    }
    if (valor.data_fim_prevista < valor.data_inicio_prevista) {
      erros.push(`${rotulo}: data_fim_prevista não pode ser anterior a data_inicio_prevista.`);
    }
    if (valor.status === "concluida" && !valor.data_conclusao) {
      erros.push(`${rotulo}: data_conclusao é obrigatória quando o status é "concluida".`);
    }
    if (valor.status !== "concluida" && valor.data_conclusao) {
      erros.push(`${rotulo}: data_conclusao deve ser null quando o status não é "concluida".`);
    }
    if (valor.status === "concluida" && valor.quantidade_produzida <= 0) {
      erros.push(`${rotulo}: ordem concluída deve ter quantidade_produzida maior que zero.`);
    }
    if (
      (valor.status === "planejada" || valor.status === "liberada") &&
      (valor.quantidade_produzida !== 0 || itens.some((item) => item.quantidade_produzida !== 0))
    ) {
      erros.push(`${rotulo}: ordem planejada ou liberada deve ter quantidade_produzida igual a zero.`);
    }

    const codigosItens = itens.map((item) => item.produto);
    if (new Set(codigosItens).size !== codigosItens.length) erros.push(`${rotulo}: produto repetido em "itens".`);
    if (!codigosItens.includes(valor.produto)) erros.push(`${rotulo}: o produto ${valor.produto} deve estar em "itens".`);

    const linhas = new Set<Linha>();
    for (const item of itens) {
      const produto = produtosPorCodigo.get(item.produto);
      if (!produto) {
        erros.push(`${rotulo}: produto ${item.produto} inexistente. Importe os produtos antes.`);
        continue;
      }
      if (produto.linha) linhas.add(produto.linha);
      if (item.quantidade_planejada < produto.lote_minimo) {
        erros.push(`${rotulo}: a quantidade de ${item.produto} é menor que o lote mínimo (${produto.lote_minimo}).`);
      }
    }
    if (linhas.size > 1) erros.push(`${rotulo}: a ordem mistura produtos da Linha Regular e da Linha Natal.`);
    const linha = valor.linha ?? [...linhas][0];
    if (!linha) erros.push(`${rotulo}: não foi possível identificar a linha da ordem.`);
    else if (linhas.size === 1 && !linhas.has(linha)) {
      erros.push(`${rotulo}: "linha" não corresponde à linha dos produtos da ordem.`);
    }

    let maquina = valor.maquina ?? null;
    if (valor.status === "planejada" && maquina) {
      erros.push(`${rotulo}: uma OP planejada (a programar) não pode ter "maquina".`);
    }
    if (maquina) {
      const recurso = recursosPorCodigo.get(maquina);
      if (!recurso || recurso.tipo !== "maquina") {
        erros.push(`${rotulo}: a máquina ${maquina} não existe em recursos.json.`);
      } else if (linha && recurso.linha !== linha) {
        erros.push(`${rotulo}: a máquina ${maquina} é da ${LINHAS[recurso.linha]}, mas a ordem é da ${LINHAS[linha]}.`);
      }
    } else if (linha && STATUS_NO_QUADRO.includes(valor.status)) {
      maquina = maquinaPadrao(recursos, linha)?.codigo ?? null;
      if (!maquina) {
        erros.push(`${rotulo}: a ${LINHAS[linha]} não tem máquina cadastrada. Importe o recursos.json antes.`);
      }
    }

    if (itens.reduce((total, item) => total + item.quantidade_planejada, 0) !== valor.quantidade_planejada) {
      erros.push(`${rotulo}: quantidade_planejada deve ser a soma das quantidades planejadas dos itens.`);
    }
    if (itens.reduce((total, item) => total + item.quantidade_produzida, 0) !== valor.quantidade_produzida) {
      erros.push(`${rotulo}: quantidade_produzida deve ser a soma das quantidades produzidas dos itens.`);
    }

    for (const numero of listaPedidos) {
      const produto = produtoDoPedido.get(numero);
      if (!produto) erros.push(`${rotulo}: pedido ${numero} inexistente. Importe os pedidos antes.`);
      else if (!codigosItens.includes(produto)) {
        erros.push(`${rotulo}: o produto do pedido ${numero} (${produto}) não está nos itens da ordem.`);
      }
    }

    if (erros.length === errosAntes && linha) {
      registros.push({
        rotulo,
        ordem: {
          ...valor,
          pedido,
          data_conclusao: valor.data_conclusao ?? null,
          observacao: valor.observacao ?? null,
          linha,
          maquina,
          pedidos: listaPedidos,
          itens,
        },
      });
    }
  }

  const numerosExistentes = new Set(existentes.map((ordem) => ordem.numero));
  const avisos: string[] = [];
  for (const registro of registros) {
    if (!numerosExistentes.has(registro.ordem.numero)) continue;
    const novo = proximoNumeroOrdem([...existentes, ...registros.map((item) => item.ordem)]);
    avisos.push(
      `${registro.rotulo}: a ${registro.ordem.numero} já existe no sistema e não será alterada; a OP do arquivo entra como ${novo}.`,
    );
    registro.ordem.numero = novo;
  }

  const sequencias = new Map<number, string>();
  const pedidoNaOrdem = new Map<string, string>();
  for (const ordem of existentes) {
    if (ordem.status === "cancelada") continue;
    for (const pedido of ordem.pedidos) pedidoNaOrdem.set(pedido, ordem.numero);
  }
  for (const { rotulo, ordem } of registros) {
    if (STATUS_ABERTOS.includes(ordem.status)) {
      const outra = sequencias.get(ordem.sequencia_programacao);
      if (outra) erros.push(`${rotulo}: sequencia_programacao ${ordem.sequencia_programacao} já usada pela ${outra} no arquivo.`);
      sequencias.set(ordem.sequencia_programacao, ordem.numero);
    }
    if (ordem.status === "cancelada") continue;
    for (const pedido of ordem.pedidos) {
      const outra = pedidoNaOrdem.get(pedido);
      if (outra) {
        erros.push(
          `${rotulo}: o pedido ${pedido} já está na ${outra}${numerosExistentes.has(outra) ? ", que já existe no sistema" : " do arquivo"}.`,
        );
      }
      pedidoNaOrdem.set(pedido, ordem.numero);
    }
  }

  const maiorSequencia = Math.max(
    0,
    ...existentes.filter((ordem) => STATUS_ABERTOS.includes(ordem.status)).map((ordem) => ordem.sequencia_programacao),
  );
  const lista = registros.map(({ ordem }) =>
    STATUS_ABERTOS.includes(ordem.status)
      ? { ...ordem, sequencia_programacao: maiorSequencia + ordem.sequencia_programacao }
      : ordem,
  );
  return { erros, avisos, registros: lista, criar: lista.length, atualizar: 0 };
}

export const gravarOrdens: Gravador<OrdemImportada> = async (tx, registros) => {
  const base = await carregarBase();
  for (const { numero, itens, data_emissao, data_inicio_prevista, data_fim_prevista, data_conclusao, ...resto } of registros) {
    await tx.ordem.create({
      data: {
        numero,
        ...resto,
        data_emissao: paraData(data_emissao),
        data_inicio_prevista: paraData(data_inicio_prevista),
        data_fim_prevista: paraData(data_fim_prevista),
        data_conclusao: data_conclusao ? paraData(data_conclusao) : null,
      },
    });
    await tx.itemOrdem.createMany({ data: itens.map((item) => ({ ordem: numero, ...item })) });
  }
  const todas = [...base.ordens, ...registros.map((ordem) => ({ ...ordem, apontamentos: [] }))];
  await gravarProgramacao(tx, todas, todas, indexar(base));
};
