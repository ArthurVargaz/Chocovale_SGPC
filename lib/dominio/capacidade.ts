import { primeiroDiaUtil, proximoDiaUtil } from "@/lib/datas";
import { arredondar } from "@/lib/formato";
import type { ItemProducao } from "@/lib/dominio/necessidade";
import type { ProdutoInfo, RecursoInfo } from "@/lib/tipos";

const TOLERANCIA = 1e-6;

type Carga = {
  razao: number;
  gargalo: string | null;
  minutosGargalo: number;
};

export type OrdemNaMaquina = {
  numero: string;
  inicio: string;
  sequencia: number;
  razao: number;
};

function minutosPorRecurso(
  itens: ItemProducao[],
  produtos: Map<string, ProdutoInfo>,
  recursos: Map<string, RecursoInfo>,
  maquina: string | null,
): Map<string, number> {
  const minutos = new Map<string, number>();
  for (const item of itens) {
    for (const etapa of produtos.get(item.produto)?.roteiro ?? []) {
      const destino = maquina && recursos.get(etapa.recurso)?.tipo === "maquina" ? maquina : etapa.recurso;
      minutos.set(destino, (minutos.get(destino) ?? 0) + item.quantidade * etapa.tempo_unitario_min);
    }
  }
  return minutos;
}

export function calcularCarga(
  itens: ItemProducao[],
  produtos: Map<string, ProdutoInfo>,
  recursos: Map<string, RecursoInfo>,
  maquina: string | null,
): Carga {
  let carga: Carga = { razao: 0, gargalo: null, minutosGargalo: 0 };
  for (const [codigo, minutos] of minutosPorRecurso(itens, produtos, recursos, maquina)) {
    const capacidade = (recursos.get(codigo)?.capacidade_horas_dia ?? 0) * 60;
    if (capacidade <= 0) continue;
    const razao = minutos / capacidade;
    if (razao > carga.razao) carga = { razao, gargalo: codigo, minutosGargalo: minutos };
  }
  return carga;
}

export function alocarMaquina(ordens: OrdemNaMaquina[]): {
  alocacoes: Map<string, string>;
  ocupacao: Map<string, number>;
  partes: Map<string, Map<string, number>>;
} {
  const ocupacao = new Map<string, number>();
  const alocacoes = new Map<string, string>();
  const partes = new Map<string, Map<string, number>>();
  const ordenadas = [...ordens].sort(
    (a, b) => a.inicio.localeCompare(b.inicio) || a.sequencia - b.sequencia,
  );
  for (const ordem of ordenadas) {
    let dia = primeiroDiaUtil(ordem.inicio);
    let restante = ordem.razao;
    let fim = dia;
    const dias = new Map<string, number>();
    while (restante > TOLERANCIA) {
      const livre = Math.max(0, 1 - (ocupacao.get(dia) ?? 0));
      const uso = Math.min(livre, restante);
      if (uso > TOLERANCIA) {
        ocupacao.set(dia, arredondar((ocupacao.get(dia) ?? 0) + uso));
        dias.set(dia, uso);
        restante -= uso;
        fim = dia;
      }
      if (restante > TOLERANCIA) dia = proximoDiaUtil(dia);
    }
    alocacoes.set(ordem.numero, fim);
    partes.set(ordem.numero, dias);
  }
  return { alocacoes, ocupacao, partes };
}

export function diaTemCapacidade(ocupacao: Map<string, number>, dia: string): boolean {
  return (ocupacao.get(dia) ?? 0) < 1 - TOLERANCIA;
}
