import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { paraData, paraISO } from "@/lib/datas";
import { STATUS_ABERTOS } from "@/lib/dominio/ordens";
import {
  campoData,
  validarEstrutura,
  verificarDuplicados,
  type Gravador,
  type Validacao,
} from "@/lib/importacao/comum";

const esquema = z.object({
  numero: z.string().regex(/^PED-\d{4}$/, "Use o formato PED-0000."),
  cliente: z.string().trim().min(1, "Informe o cliente."),
  produto: z.string().regex(/^P\d{3}$/, "Use o formato P000."),
  quantidade: z.number().int().gt(0),
  data_pedido: campoData,
  data_entrega: campoData,
  prioridade: z.enum(["alta", "normal", "baixa"]),
  status: z.enum(["pendente", "em_producao", "atendido", "cancelado"]),
});

type PedidoImportado = z.infer<typeof esquema>;

export async function validarPedidos(dados: unknown[]): Promise<Validacao<PedidoImportado>> {
  const { erros, validos } = validarEstrutura(dados, esquema, "numero");
  verificarDuplicados(validos, (pedido) => pedido.numero, "numero", erros);

  const [produtos, existentes, ordensAbertas] = await Promise.all([
    prisma.produto.findMany({ select: { codigo: true, ativo: true, lote_minimo: true } }),
    prisma.pedido.findMany(),
    prisma.ordem.findMany({ where: { status: { in: STATUS_ABERTOS } }, select: { numero: true, pedidos: true } }),
  ]);
  const produtosPorCodigo = new Map(produtos.map((produto) => [produto.codigo, produto]));
  const pedidosExistentes = new Map(existentes.map((pedido) => [pedido.numero, pedido]));

  for (const { rotulo, valor } of validos) {
    if (valor.data_entrega < valor.data_pedido) {
      erros.push(`${rotulo}: a data de entrega não pode ser anterior à data do pedido.`);
    }
    const produto = produtosPorCodigo.get(valor.produto);
    if (!produto) {
      erros.push(`${rotulo}: produto ${valor.produto} inexistente. Importe os produtos antes.`);
    } else if (!produto.ativo) {
      erros.push(`${rotulo}: o produto ${valor.produto} está inativo.`);
    } else if (valor.quantidade < produto.lote_minimo) {
      erros.push(`${rotulo}: a quantidade ${valor.quantidade} é menor que o lote mínimo (${produto.lote_minimo}) do produto.`);
    }
    const existente = pedidosExistentes.get(valor.numero);
    const ordem = ordensAbertas.find((item) => item.pedidos.includes(valor.numero));
    if (
      existente &&
      ordem &&
      (existente.produto !== valor.produto ||
        existente.quantidade !== valor.quantidade ||
        existente.status !== valor.status ||
        paraISO(existente.data_pedido) !== valor.data_pedido)
    ) {
      erros.push(`${rotulo}: o pedido está na ${ordem.numero} em aberto; produto, quantidade, data e status não podem mudar.`);
    }
  }

  const registros = validos.map((registro) => registro.valor);
  const criar = registros.filter((pedido) => !pedidosExistentes.has(pedido.numero)).length;
  return { erros, registros, criar, atualizar: registros.length - criar };
}

export const gravarPedidos: Gravador<PedidoImportado> = async (tx, registros) => {
  for (const { numero, data_pedido, data_entrega, ...resto } of registros) {
    const dados = { ...resto, data_pedido: paraData(data_pedido), data_entrega: paraData(data_entrega) };
    await tx.pedido.upsert({ where: { numero }, create: { numero, ...dados }, update: dados });
  }
};
