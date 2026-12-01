"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { mensagemDeErro } from "@/lib/erros";
import type { Gravador, TipoImportacao, Validacao } from "@/lib/importacao/comum";
import { gravarEstoque, validarEstoque } from "@/lib/importacao/estoque";
import { gravarEstruturas, validarEstruturas } from "@/lib/importacao/estrutura";
import { gravarMateriais, validarMateriais } from "@/lib/importacao/materiais";
import { gravarOrdens, validarOrdens } from "@/lib/importacao/ordens";
import { gravarPedidos, validarPedidos } from "@/lib/importacao/pedidos";
import { gravarProdutos, validarProdutos } from "@/lib/importacao/produtos";
import { gravarRecursos, validarRecursos } from "@/lib/importacao/recursos";

export type ResultadoImportacao =
  | { ok: true; confirmado: boolean; criar: number; atualizar: number; avisos: string[] }
  | { ok: false; erros: string[] };

async function processar<T>(
  validar: (dados: unknown[]) => Promise<Validacao<T>>,
  gravar: Gravador<T>,
  dados: unknown[],
  confirmar: boolean,
): Promise<ResultadoImportacao> {
  const validacao = await validar(dados);
  if (validacao.erros.length > 0) return { ok: false, erros: validacao.erros };
  if (confirmar) {
    await prisma.$transaction((tx) => gravar(tx, validacao.registros), { timeout: 60_000, maxWait: 10_000 });
    revalidatePath("/", "layout");
  }
  return {
    ok: true,
    confirmado: confirmar,
    criar: validacao.criar,
    atualizar: validacao.atualizar,
    avisos: validacao.avisos ?? [],
  };
}

export async function importarArquivo(
  tipo: TipoImportacao,
  conteudo: string,
  confirmar: boolean,
): Promise<ResultadoImportacao> {
  let dados: unknown;
  try {
    dados = JSON.parse(conteudo.replace(/^﻿/, ""));
  } catch (erro) {
    return { ok: false, erros: [`O conteúdo não é um JSON válido: ${(erro as Error).message}`] };
  }
  if (!Array.isArray(dados)) return { ok: false, erros: ["A raiz do arquivo deve ser um array de objetos."] };
  if (dados.length === 0) return { ok: false, erros: ["O arquivo não tem registros."] };

  try {
    switch (tipo) {
      case "recursos":
        return await processar(validarRecursos, gravarRecursos, dados, confirmar);
      case "materiais":
        return await processar(validarMateriais, gravarMateriais, dados, confirmar);
      case "produtos":
        return await processar(validarProdutos, gravarProdutos, dados, confirmar);
      case "estrutura_produtos":
        return await processar(validarEstruturas, gravarEstruturas, dados, confirmar);
      case "estoque":
        return await processar(validarEstoque, gravarEstoque, dados, confirmar);
      case "pedidos":
        return await processar(validarPedidos, gravarPedidos, dados, confirmar);
      case "ordens_producao":
        return await processar(validarOrdens, gravarOrdens, dados, confirmar);
      default:
        return { ok: false, erros: ["Tipo de importação desconhecido."] };
    }
  } catch (erro) {
    return { ok: false, erros: [mensagemDeErro(erro)] };
  }
}
