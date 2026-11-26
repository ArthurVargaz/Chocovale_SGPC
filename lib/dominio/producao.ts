import { diaDoInstante, inicioDoDiaMs, somarDias } from "@/lib/datas";
import type { ApontamentoInfo, OrdemInfo, RecursoInfo } from "@/lib/tipos";

type TempoProducao = {
  acumuladoMs: number;
  emExecucaoDesde: string | null;
};

type Intervalo = { inicio: number; fim: number };

export type ItemEmProducao = {
  produto: string;
  descricao: string;
  planejado: number;
  produzidoBase: number;
  minutosPorUnidade: number;
};

type SituacaoMaquina = {
  capacidadeMs: number;
  usoHojeMs: number;
  esgotadaHoje: boolean;
  emExecucao: OrdemInfo | null;
  limite: number | null;
};

function lerIntervalos(apontamentos: ApontamentoInfo[]): { fechados: Intervalo[]; abertoDesde: string | null } {
  const fechados: Intervalo[] = [];
  let abertoDesde: string | null = null;
  const ordenados = [...apontamentos].sort((a, b) => a.data_hora.localeCompare(b.data_hora));
  for (const apontamento of ordenados) {
    if ((apontamento.tipo === "inicio" || apontamento.tipo === "retomada") && !abertoDesde) {
      abertoDesde = apontamento.data_hora;
    } else if ((apontamento.tipo === "parada" || apontamento.tipo === "conclusao") && abertoDesde) {
      fechados.push({ inicio: Date.parse(abertoDesde), fim: Date.parse(apontamento.data_hora) });
      abertoDesde = null;
    }
  }
  return { fechados, abertoDesde };
}

export function calcularTempo(apontamentos: ApontamentoInfo[]): TempoProducao {
  const { fechados, abertoDesde } = lerIntervalos(apontamentos);
  return {
    acumuladoMs: fechados.reduce((total, intervalo) => total + intervalo.fim - intervalo.inicio, 0),
    emExecucaoDesde: abertoDesde,
  };
}

export function tempoDecorridoMs(tempo: TempoProducao, agora: number): number {
  if (!tempo.emExecucaoDesde) return tempo.acumuladoMs;
  return tempo.acumuladoMs + Math.max(0, agora - new Date(tempo.emExecucaoDesde).getTime());
}

export function calcularProgresso(
  ordem: Pick<OrdemInfo, "status" | "quantidade_planejada" | "quantidade_produzida">,
  decorridoMs: number,
  minutosPrevistos: number,
): number {
  if (ordem.status === "concluida") return 1;
  const porQuantidade = ordem.quantidade_planejada > 0 ? ordem.quantidade_produzida / ordem.quantidade_planejada : 0;
  if (ordem.status !== "em_producao") return Math.min(porQuantidade, 1);
  const porTempo = minutosPrevistos > 0 ? decorridoMs / (minutosPrevistos * 60_000) : 0;
  return Math.min(Math.max(porQuantidade, porTempo), 0.99);
}

export function producaoPorItem(
  itens: ItemEmProducao[],
  status: OrdemInfo["status"],
  decorridoMs: number,
): number[] {
  if (status === "concluida") return itens.map((item) => item.planejado);
  if (status !== "em_producao") return itens.map((item) => item.produzidoBase);
  const totalMinutos = itens.reduce((soma, item) => soma + item.planejado * item.minutosPorUnidade, 0);
  let restante = Math.min(decorridoMs / 60_000, totalMinutos * 0.99);
  return itens.map((item) => {
    const minutos = item.planejado * item.minutosPorUnidade;
    const usados = Math.min(minutos, restante);
    restante -= usados;
    const feitos = item.minutosPorUnidade > 0 ? Math.floor(usados / item.minutosPorUnidade + 1e-9) : 0;
    return Math.min(item.planejado, Math.max(item.produzidoBase, feitos));
  });
}

function usoNoDia(intervalos: Intervalo[], dia: string): number {
  const inicioDia = inicioDoDiaMs(dia);
  const fimDia = inicioDoDiaMs(somarDias(dia, 1));
  return intervalos.reduce(
    (total, intervalo) => total + Math.max(0, Math.min(intervalo.fim, fimDia) - Math.max(intervalo.inicio, inicioDia)),
    0,
  );
}

function momentoDoLimite(fechados: Intervalo[], inicioExecucao: number, capacidadeMs: number): number {
  let dia = diaDoInstante(inicioExecucao);
  for (;;) {
    const fimDia = inicioDoDiaMs(somarDias(dia, 1));
    const comeco = Math.max(inicioExecucao, inicioDoDiaMs(dia));
    const restante = Math.max(0, capacidadeMs - usoNoDia(fechados, dia));
    if (comeco + restante <= fimDia) return comeco + restante;
    dia = somarDias(dia, 1);
  }
}

export function situacaoDaMaquina(ordens: OrdemInfo[], maquina: RecursoInfo, agora: number): SituacaoMaquina {
  const capacidadeMs = maquina.capacidade_horas_dia * 3_600_000;
  const fechados: Intervalo[] = [];
  let emExecucao: OrdemInfo | null = null;
  let inicioExecucao: number | null = null;
  for (const ordem of ordens) {
    if (ordem.maquina !== maquina.codigo) continue;
    const intervalos = lerIntervalos(ordem.apontamentos);
    fechados.push(...intervalos.fechados);
    if (intervalos.abertoDesde && ordem.status === "em_producao") {
      emExecucao = ordem;
      inicioExecucao = Date.parse(intervalos.abertoDesde);
    }
  }
  const limite = inicioExecucao === null ? null : momentoDoLimite(fechados, inicioExecucao, capacidadeMs);
  const intervalosHoje =
    inicioExecucao === null ? fechados : [...fechados, { inicio: inicioExecucao, fim: Math.min(agora, limite!) }];
  const usoHojeMs = usoNoDia(intervalosHoje, diaDoInstante(agora));
  return { capacidadeMs, usoHojeMs, esgotadaHoje: usoHojeMs >= capacidadeMs - 1000, emExecucao, limite };
}
