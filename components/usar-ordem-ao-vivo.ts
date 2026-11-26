"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { diaDoInstante, inicioDoDiaMs } from "@/lib/datas";
import { calcularProgresso, producaoPorItem, tempoDecorridoMs } from "@/lib/dominio/producao";
import type { OrdemEmCurso } from "@/lib/paineis";

export function useOrdemAoVivo(ordem: OrdemEmCurso) {
  const router = useRouter();
  const [agora, setAgora] = useState<number | null>(null);
  const rodandoNoServidor = ordem.status === "em_producao" && Boolean(ordem.emExecucaoDesde);
  const limite = ordem.limiteEm ? Date.parse(ordem.limiteEm) : null;
  const atingiuLimite = rodandoNoServidor && limite !== null && agora !== null && agora >= limite;
  const emExecucao = rodandoNoServidor && !atingiuLimite;

  useEffect(() => {
    setAgora(Date.now());
    if (!emExecucao) return;
    const intervalo = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(intervalo);
  }, [emExecucao]);

  useEffect(() => {
    if (atingiuLimite) router.refresh();
  }, [atingiuLimite, router]);

  const tempo = { acumuladoMs: ordem.acumuladoMs, emExecucaoDesde: ordem.emExecucaoDesde };
  const momento = atingiuLimite ? limite : agora;
  const decorridoMs = momento === null ? ordem.acumuladoMs : tempoDecorridoMs(tempo, momento);
  const progresso = calcularProgresso(
    { status: ordem.status, quantidade_planejada: ordem.planejado, quantidade_produzida: ordem.produzidoBase },
    decorridoMs,
    ordem.minutosPrevistos,
  );
  const produzidoPorItem = producaoPorItem(ordem.itens, ordem.status, decorridoMs);
  const calculadoEm = Date.parse(ordem.calculadoEm);
  const instante = momento === null ? null : Math.max(calculadoEm, momento);
  const usoHojeMs =
    rodandoNoServidor && instante !== null
      ? Math.min(
          ordem.capacidadeDiaMs,
          diaDoInstante(instante) === diaDoInstante(calculadoEm)
            ? ordem.usoHojeMs + (instante - calculadoEm)
            : instante - inicioDoDiaMs(diaDoInstante(instante)),
        )
      : ordem.usoHojeMs;

  return {
    emExecucao,
    pronto: agora !== null,
    decorridoMs,
    progresso,
    produzidoPorItem,
    produzido: produzidoPorItem.reduce((soma, quantidade) => soma + quantidade, 0),
    usoHojeMs,
    esgotadaHoje: ordem.esgotadaHoje || atingiuLimite,
  };
}
