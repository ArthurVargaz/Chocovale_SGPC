import { prisma } from "@/lib/prisma";
import { hojeISO, paraISO } from "@/lib/datas";
import { aplicarPausasAutomaticas } from "@/lib/pausas";
import type { Base, MaterialInfo, OrdemInfo, ProdutoInfo, RecursoInfo } from "@/lib/tipos";

export async function carregarBase(): Promise<Base> {
  const [produtos, recursos, materiais, pedidos, ordens] = await Promise.all([
    prisma.produto.findMany({
      include: {
        roteiro: { include: { recursoRef: true }, orderBy: { sequencia: "asc" } },
        componentes: { orderBy: { material: "asc" } },
      },
      orderBy: { codigo: "asc" },
    }),
    prisma.recurso.findMany({ orderBy: { codigo: "asc" } }),
    prisma.material.findMany({ include: { estoque: true }, orderBy: { codigo: "asc" } }),
    prisma.pedido.findMany({ orderBy: [{ data_entrega: "asc" }, { numero: "asc" }] }),
    prisma.ordem.findMany({
      include: {
        itens: { orderBy: { quantidade_planejada: "desc" } },
        apontamentos: { orderBy: { data_hora: "asc" } },
      },
      orderBy: [{ sequencia_programacao: "asc" }, { numero: "asc" }],
    }),
  ]);

  const base: Base = {
    hoje: hojeISO(),
    produtos: produtos.map((produto) => ({
      codigo: produto.codigo,
      descricao: produto.descricao,
      unidade_medida: produto.unidade_medida,
      lote_minimo: produto.lote_minimo,
      ativo: produto.ativo,
      linha: produto.roteiro[0]?.recursoRef.linha ?? null,
      roteiro: produto.roteiro.map(({ sequencia, recurso, tempo_unitario_min }) => ({
        sequencia,
        recurso,
        tempo_unitario_min,
      })),
      componentes: produto.componentes.map(({ material, quantidade, perda_percentual }) => ({
        material,
        quantidade,
        perda_percentual,
      })),
    })),
    recursos: recursos.map(({ codigo, descricao, tipo, capacidade_horas_dia, status, linha }) => ({
      codigo,
      descricao,
      tipo,
      capacidade_horas_dia,
      status,
      linha,
    })),
    materiais: materiais.map((material) => ({
      codigo: material.codigo,
      descricao: material.descricao,
      tipo: material.tipo,
      unidade_medida: material.unidade_medida,
      prazo_reposicao_dias: material.prazo_reposicao_dias,
      estoque: material.estoque
        ? {
            quantidade_disponivel: material.estoque.quantidade_disponivel,
            quantidade_reservada: material.estoque.quantidade_reservada,
            estoque_minimo: material.estoque.estoque_minimo,
            data_atualizacao: paraISO(material.estoque.data_atualizacao),
          }
        : null,
    })),
    pedidos: pedidos.map((pedido) => ({
      numero: pedido.numero,
      cliente: pedido.cliente,
      produto: pedido.produto,
      quantidade: pedido.quantidade,
      data_pedido: paraISO(pedido.data_pedido),
      data_entrega: paraISO(pedido.data_entrega),
      prioridade: pedido.prioridade,
      status: pedido.status,
    })),
    ordens: ordens.map((ordem) => ({
      numero: ordem.numero,
      produto: ordem.produto,
      pedido: ordem.pedido,
      prioridade: ordem.prioridade,
      sequencia_programacao: ordem.sequencia_programacao,
      quantidade_planejada: ordem.quantidade_planejada,
      quantidade_produzida: ordem.quantidade_produzida,
      data_emissao: paraISO(ordem.data_emissao),
      data_inicio_prevista: paraISO(ordem.data_inicio_prevista),
      data_fim_prevista: paraISO(ordem.data_fim_prevista),
      data_conclusao: ordem.data_conclusao ? paraISO(ordem.data_conclusao) : null,
      status: ordem.status,
      observacao: ordem.observacao,
      linha: ordem.linha,
      maquina: ordem.maquina,
      pedidos: ordem.pedidos,
      itens: ordem.itens.map(({ produto, quantidade_planejada, quantidade_produzida }) => ({
        produto,
        quantidade_planejada,
        quantidade_produzida,
      })),
      apontamentos: ordem.apontamentos.map(({ tipo, data_hora }) => ({
        tipo,
        data_hora: data_hora.toISOString(),
      })),
    })),
  };
  await aplicarPausasAutomaticas(base);
  return base;
}

export type Indices = {
  produtos: Map<string, ProdutoInfo>;
  recursos: Map<string, RecursoInfo>;
  materiais: Map<string, MaterialInfo>;
  ordemDoPedido: Map<string, OrdemInfo>;
};

export function indexar(base: Base): Indices {
  const ordemDoPedido = new Map<string, OrdemInfo>();
  for (const ordem of base.ordens) {
    if (ordem.status === "cancelada") continue;
    for (const pedido of ordem.pedidos) ordemDoPedido.set(pedido, ordem);
  }
  return {
    produtos: new Map(base.produtos.map((produto) => [produto.codigo, produto])),
    recursos: new Map(base.recursos.map((recurso) => [recurso.codigo, recurso])),
    materiais: new Map(base.materiais.map((material) => [material.codigo, material])),
    ordemDoPedido,
  };
}
