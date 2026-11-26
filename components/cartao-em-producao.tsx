"use client";

import { Progresso } from "@/components/progresso";
import { useOrdemAoVivo } from "@/components/usar-ordem-ao-vivo";
import { formatarDuracao, formatarInteiro } from "@/lib/formato";
import { LINHAS } from "@/lib/rotulos";
import type { OrdemEmCurso } from "@/lib/paineis";

export function CartaoEmProducao({ ordem }: { ordem: OrdemEmCurso }) {
  const vivo = useOrdemAoVivo(ordem);
  const natal = ordem.linha === "natal";

  return (
    <div className={`cartao-ordem-viva h-100${natal ? " natal" : ""}${vivo.emExecucao ? " em-execucao" : ""}`}>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <span className={`selo selo-${ordem.linha}`}>{LINHAS[ordem.linha]}</span>
        <span className="codigo">{ordem.numero}</span>
        {!vivo.emExecucao && (
          <span className="selo selo-producao">
            {vivo.esgotadaHoje ? "Pausada · capacidade do dia" : "Linha parada"}
          </span>
        )}
      </div>
      <h3 className="titulo-ordem">{ordem.produtos.join(" + ")}</h3>
      <p className="texto-pequeno texto-suave mt-1 mb-0">
        Cliente: <strong className="texto-choco">{ordem.clientes.join(", ") || "Estoque"}</strong>
        {ordem.maquina && (
          <>
            {" "}
            · Máquina: <strong className="texto-choco">{ordem.maquina}</strong>
          </>
        )}
      </p>
      <hr className="my-3" />
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2 texto-pequeno">
        <span>
          Produzido: <strong className="mono texto-choco">{formatarInteiro(vivo.produzido)} un.</strong> de{" "}
          {formatarInteiro(ordem.planejado)} un.
        </span>
        <span className="cronometro">
          <i className="bi bi-clock" />
          {vivo.pronto ? formatarDuracao(vivo.decorridoMs) : "--:--:--"}
        </span>
      </div>
      <Progresso valor={vivo.progresso} classe={natal ? "natal" : ""} />
    </div>
  );
}
