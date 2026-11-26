import type { Linha, Prioridade, StatusOrdem } from "@prisma/client";
import { alocarMaquina, calcularCarga, type OrdemNaMaquina } from "@/lib/dominio/capacidade";
import type { ItemProducao } from "@/lib/dominio/necessidade";
import type { Indices } from "@/lib/consultas";
import type { OrdemInfo, RecursoInfo } from "@/lib/tipos";

export const STATUS_ABERTOS: StatusOrdem[] = ["planejada", "liberada", "em_producao"];
export const STATUS_NO_QUADRO: StatusOrdem[] = ["liberada", "em_producao", "concluida"];

const ORDEM_LINHAS: Linha[] = ["regular", "natal"];
const PESO_PRIORIDADE: Record<Prioridade, number> = { alta: 0, normal: 1, baixa: 2 };

export function itensDaOrdem(ordem: Pick<OrdemInfo, "itens">): ItemProducao[] {
  return ordem.itens.map((item) => ({ produto: item.produto, quantidade: item.quantidade_planejada }));
}

export function maquinasOrdenadas(recursos: Iterable<RecursoInfo>): RecursoInfo[] {
  return [...recursos]
    .filter((recurso) => recurso.tipo === "maquina")
    .sort(
      (a, b) => ORDEM_LINHAS.indexOf(a.linha) - ORDEM_LINHAS.indexOf(b.linha) || a.codigo.localeCompare(b.codigo),
    );
}

export function maquinaPadrao(recursos: Iterable<RecursoInfo>, linha: Linha): RecursoInfo | undefined {
  const daLinha = maquinasOrdenadas(recursos).filter((recurso) => recurso.linha === linha);
  return (
    daLinha.find((recurso) => recurso.status === "disponivel") ??
    daLinha.find((recurso) => recurso.status !== "inativo") ??
    daLinha[0]
  );
}

export function recursosDaOrdem(ordem: Pick<OrdemInfo, "itens" | "maquina">, indices: Indices): RecursoInfo[] {
  const codigos = new Set<string>();
  for (const item of ordem.itens) {
    for (const etapa of indices.produtos.get(item.produto)?.roteiro ?? []) {
      const ehMaquina = indices.recursos.get(etapa.recurso)?.tipo === "maquina";
      codigos.add(ordem.maquina && ehMaquina ? ordem.maquina : etapa.recurso);
    }
  }
  if (ordem.maquina) codigos.add(ordem.maquina);
  return [...codigos]
    .map((codigo) => indices.recursos.get(codigo))
    .filter((recurso): recurso is RecursoInfo => recurso !== undefined);
}

export function cargaDaOrdem(ordem: Pick<OrdemInfo, "itens" | "maquina">, indices: Indices) {
  return calcularCarga(itensDaOrdem(ordem), indices.produtos, indices.recursos, ordem.maquina);
}

export function prioridadeMaisAlta(prioridades: Prioridade[]): Prioridade {
  return [...prioridades].sort((a, b) => PESO_PRIORIDADE[a] - PESO_PRIORIDADE[b])[0] ?? "normal";
}

export function proximoNumeroOrdem(ordens: Pick<OrdemInfo, "numero">[]): string {
  const maior = ordens.reduce((acumulado, ordem) => Math.max(acumulado, Number(ordem.numero.slice(3)) || 0), 0);
  return `OP-${String(maior + 1).padStart(4, "0")}`;
}

export function ordensNaMaquina(ordens: OrdemInfo[], maquina: string, indices: Indices): OrdemNaMaquina[] {
  return ordens
    .filter((ordem) => ordem.maquina === maquina && STATUS_NO_QUADRO.includes(ordem.status))
    .map((ordem) => ({
      numero: ordem.numero,
      inicio: ordem.data_inicio_prevista,
      sequencia: ordem.sequencia_programacao,
      razao: cargaDaOrdem(ordem, indices).razao,
    }));
}

export function programacaoPorMaquina(ordens: OrdemInfo[], indices: Indices) {
  const ocupacao: Record<string, Record<string, number>> = {};
  const partes = new Map<string, Map<string, number>>();
  for (const maquina of maquinasOrdenadas(indices.recursos.values())) {
    const resultado = alocarMaquina(ordensNaMaquina(ordens, maquina.codigo, indices));
    ocupacao[maquina.codigo] = Object.fromEntries(resultado.ocupacao);
    for (const [numero, dias] of resultado.partes) partes.set(numero, dias);
  }
  return { ocupacao, partes };
}

export function unidadesPorDia(quantidade: number, partes: Map<string, number> | undefined): Record<string, number> {
  const total = [...(partes?.values() ?? [])].reduce((soma, uso) => soma + uso, 0);
  const resultado: Record<string, number> = {};
  if (!partes || total <= 0) return resultado;
  let acumulado = 0;
  let anterior = 0;
  for (const [dia, uso] of partes) {
    acumulado += uso;
    const ate = Math.round((quantidade * acumulado) / total);
    resultado[dia] = ate - anterior;
    anterior = ate;
  }
  return resultado;
}

export function renumerarSequencias(
  ordens: Pick<OrdemInfo, "numero" | "status" | "data_inicio_prevista" | "sequencia_programacao">[],
): Map<string, number> {
  const programadas = ordens
    .filter((ordem) => ordem.status === "liberada" || ordem.status === "em_producao")
    .sort(
      (a, b) =>
        a.data_inicio_prevista.localeCompare(b.data_inicio_prevista) ||
        a.sequencia_programacao - b.sequencia_programacao,
    );
  const planejadas = ordens
    .filter((ordem) => ordem.status === "planejada")
    .sort((a, b) => a.sequencia_programacao - b.sequencia_programacao);
  return new Map([...programadas, ...planejadas].map((ordem, indice) => [ordem.numero, indice + 1]));
}
