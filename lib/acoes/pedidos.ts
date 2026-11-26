"use server";

import { revalidatePath } from "next/cache";
import type { Linha, Prioridade } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { carregarBase, indexar } from "@/lib/consultas";
import { isoValido, paraData } from "@/lib/datas";
import { ErroNegocio, mensagemDeErro } from "@/lib/erros";
import { reservarEstoque } from "@/lib/estoque";
import { calcularFaltas, calcularNecessidades, produtosSemEstrutura } from "@/lib/dominio/necessidade";
import { prioridadeMaisAlta, proximoNumeroOrdem, STATUS_ABERTOS } from "@/lib/dominio/ordens";
import { LINHAS } from "@/lib/rotulos";
import type { Falta, ResultadoAcao } from "@/lib/tipos";

export type ResultadoGerarOrdem =
  | {
      ok: true;
      numero: string;
      linha: Linha;
      itens: { produto: string; descricao: string; quantidade: number }[];
      reservas: { material: string; descricao: string; unidade_medida: string; quantidade: number }[];
    }
  | { ok: false; erro: string; faltas?: Falta[] };

type DadosPedido = {
  cliente: string;
  produto: string;
  quantidade: number;
  data_entrega: string;
  prioridade: Prioridade;
};

export async function gerarOrdem(numeros: string[]): Promise<ResultadoGerarOrdem> {
  try {
    if (numeros.length === 0) throw new ErroNegocio("Selecione ao menos um pedido.");
    const base = await carregarBase();
    const indices = indexar(base);
    const pedidos = numeros.map((numero) => {
      const pedido = base.pedidos.find((item) => item.numero === numero);
      if (!pedido) throw new ErroNegocio(`Pedido ${numero} não encontrado.`);
      if (pedido.status !== "pendente") throw new ErroNegocio(`O pedido ${numero} não está pendente.`);
      const ordem = indices.ordemDoPedido.get(numero);
      if (ordem) throw new ErroNegocio(`O pedido ${numero} já está na ${ordem.numero}.`);
      return pedido;
    });

    const linhas = new Set(pedidos.map((pedido) => indices.produtos.get(pedido.produto)?.linha ?? null));
    if (linhas.has(null)) throw new ErroNegocio("Há pedido com produto sem roteiro de fabricação cadastrado.");
    if (linhas.size > 1) {
      throw new ErroNegocio("Não é possível misturar pedidos da Linha Regular com pedidos da Linha Natal.");
    }
    const linha = [...linhas][0] as Linha;

    const quantidades = new Map<string, number>();
    for (const pedido of pedidos) quantidades.set(pedido.produto, (quantidades.get(pedido.produto) ?? 0) + pedido.quantidade);
    const itens = [...quantidades]
      .map(([produto, quantidade]) => ({ produto, quantidade }))
      .sort((a, b) => b.quantidade - a.quantidade);

    const semEstrutura = produtosSemEstrutura(itens, indices.produtos);
    if (semEstrutura.length > 0) {
      throw new ErroNegocio(`Produto sem estrutura cadastrada: ${semEstrutura.join(", ")}. Importe a estrutura de produtos.`);
    }

    const necessidades = calcularNecessidades(itens, indices.produtos);
    const faltas = calcularFaltas(necessidades, indices.materiais);
    if (faltas.length > 0) {
      return { ok: false, erro: "O saldo livre não cobre a necessidade dos pedidos selecionados.", faltas };
    }

    const numero = proximoNumeroOrdem(base.ordens);
    const sequencia =
      base.ordens
        .filter((ordem) => STATUS_ABERTOS.includes(ordem.status))
        .reduce((maior, ordem) => Math.max(maior, ordem.sequencia_programacao), 0) + 1;
    const pedidosOrdenados = [...pedidos].sort((a, b) => a.numero.localeCompare(b.numero));
    const hoje = paraData(base.hoje);
    const quantidadeTotal = itens.reduce((total, item) => total + item.quantidade, 0);

    await prisma.$transaction(
      async (tx) => {
        await tx.ordem.create({
          data: {
            numero,
            produto: itens[0].produto,
            pedido: pedidosOrdenados[0].numero,
            prioridade: prioridadeMaisAlta(pedidos.map((pedido) => pedido.prioridade)),
            sequencia_programacao: sequencia,
            quantidade_planejada: quantidadeTotal,
            quantidade_produzida: 0,
            data_emissao: hoje,
            data_inicio_prevista: hoje,
            data_fim_prevista: hoje,
            status: "planejada",
            linha,
            pedidos: pedidosOrdenados.map((pedido) => pedido.numero),
            itens: {
              create: itens.map((item) => ({
                produto: item.produto,
                quantidade_planejada: item.quantidade,
                quantidade_produzida: 0,
              })),
            },
          },
        });
        await reservarEstoque(tx, numero, necessidades, base.hoje);
      },
      { timeout: 30_000, maxWait: 10_000 },
    );

    revalidatePath("/", "layout");
    return {
      ok: true,
      numero,
      linha,
      itens: itens.map((item) => ({
        ...item,
        descricao: indices.produtos.get(item.produto)?.descricao ?? item.produto,
      })),
      reservas: [...necessidades].map(([material, quantidade]) => ({
        material,
        descricao: indices.materiais.get(material)?.descricao ?? material,
        unidade_medida: indices.materiais.get(material)?.unidade_medida ?? "",
        quantidade,
      })),
    };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}

export async function editarPedido(numero: string, dados: DadosPedido): Promise<ResultadoAcao> {
  try {
    const base = await carregarBase();
    const indices = indexar(base);
    const pedido = base.pedidos.find((item) => item.numero === numero);
    if (!pedido) throw new ErroNegocio("Pedido não encontrado.");
    if (pedido.status !== "pendente" || indices.ordemDoPedido.has(numero)) {
      throw new ErroNegocio("Só é possível editar pedidos pendentes sem OP.");
    }
    const cliente = dados.cliente.trim();
    if (!cliente) throw new ErroNegocio("Informe o cliente.");
    const produto = indices.produtos.get(dados.produto);
    if (!produto || !produto.ativo) throw new ErroNegocio("Selecione um produto ativo.");
    if (!produto.linha) throw new ErroNegocio("O produto selecionado não tem roteiro de fabricação.");
    if (!Number.isInteger(dados.quantidade) || dados.quantidade < produto.lote_minimo) {
      throw new ErroNegocio(`A quantidade deve ser um número inteiro de no mínimo ${produto.lote_minimo} (lote mínimo).`);
    }
    if (!isoValido(dados.data_entrega) || dados.data_entrega < pedido.data_pedido) {
      throw new ErroNegocio("A data de entrega deve ser igual ou posterior à data do pedido.");
    }
    if (!["alta", "normal", "baixa"].includes(dados.prioridade)) throw new ErroNegocio("Prioridade inválida.");

    await prisma.pedido.update({
      where: { numero },
      data: {
        cliente,
        produto: produto.codigo,
        quantidade: dados.quantidade,
        data_entrega: paraData(dados.data_entrega),
        prioridade: dados.prioridade,
      },
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}

export async function cancelarPedido(numero: string): Promise<ResultadoAcao> {
  try {
    const base = await carregarBase();
    const indices = indexar(base);
    const pedido = base.pedidos.find((item) => item.numero === numero);
    if (!pedido) throw new ErroNegocio("Pedido não encontrado.");
    const ordem = indices.ordemDoPedido.get(numero);
    if (pedido.status !== "pendente" || ordem) {
      throw new ErroNegocio(
        ordem
          ? `O pedido está na ${ordem.numero} (${LINHAS[ordem.linha]}). Cancele a OP antes.`
          : "Só é possível cancelar pedidos pendentes.",
      );
    }
    await prisma.pedido.update({ where: { numero }, data: { status: "cancelado" } });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: mensagemDeErro(erro) };
  }
}
