"use client";

import { useState } from "react";
import { Modal } from "@/components/modal";
import { Progresso } from "@/components/progresso";
import { useAcao } from "@/components/usar-acao";
import { useOrdemAoVivo } from "@/components/usar-ordem-ao-vivo";
import { concluirProducao, iniciarProducao, registrarParada, retomarProducao } from "@/lib/acoes/producao";
import { formatarData } from "@/lib/datas";
import { formatarDuracao, formatarHoras, formatarInteiro } from "@/lib/formato";
import { LINHAS } from "@/lib/rotulos";
import type { OrdemEmCurso } from "@/lib/paineis";

export function CartaoProducao({ ordem }: { ordem: OrdemEmCurso }) {
  const vivo = useOrdemAoVivo(ordem);
  const { pendente, executar } = useAcao();
  const [confirmando, setConfirmando] = useState(false);
  const natal = ordem.linha === "natal";
  const emProducao = ordem.status === "em_producao";
  const bloqueada = ordem.indisponiveis.length > 0;
  const semCapacidade = vivo.esgotadaHoje && !vivo.emExecucao;

  const estado = emProducao
    ? vivo.emExecucao
      ? { texto: "Em execução", classe: "" }
      : semCapacidade
        ? { texto: "Pausada automaticamente · capacidade do dia atingida", classe: " parado" }
        : { texto: "Linha parada", classe: " parado" }
    : { texto: `Aguardando início · previsto para ${formatarData(ordem.inicioPrevisto)}`, classe: " inativo" };

  return (
    <section className={`cartao cartao-producao${natal ? " natal" : ""}`}>
      <div className="p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div className="d-flex gap-3 min-w-0">
            <div className={`icone-caixa${natal ? "" : " escuro"}`}>
              <i className="bi bi-gear-wide-connected" />
            </div>
            <div className="min-w-0">
              <div className="mono texto-pequeno texto-suave">{ordem.numero}</div>
              <h2 className="titulo-ordem fs-5">{ordem.produtos.join(" + ")}</h2>
              <div className="texto-pequeno texto-suave">Cliente: {ordem.clientes.join(", ") || "Ordem para estoque"}</div>
            </div>
          </div>
          <div className="cronometro-grande">
            <span className="icone">
              <i className="bi bi-stopwatch" />
            </span>
            <span>
              <span className="rotulo d-block">TEMPO DE PRODUÇÃO</span>
              <span className="valor">{vivo.pronto ? formatarDuracao(vivo.decorridoMs) : "--:--:--"}</span>
            </span>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 texto-pequeno mt-3">
          <span className={`ponto${estado.classe}`} />
          <span className="fw-semibold">{estado.texto}</span>
        </div>

        <div className="caixa-dados my-3">
          <div>
            <div className="rotulo-secao">Programado</div>
            <div className="mono fs-6 fw-semibold texto-choco">{formatarInteiro(ordem.planejado)} un.</div>
          </div>
          <div>
            <div className="rotulo-secao">Produzido</div>
            <div className="mono fs-6 fw-semibold texto-choco">{formatarInteiro(vivo.produzido)} un.</div>
          </div>
          <div>
            <div className="rotulo-secao">Linha de produção</div>
            <div className="fw-semibold texto-choco">{LINHAS[ordem.linha]}</div>
            {ordem.maquina && <div className="texto-pequeno texto-suave">{ordem.maquina}</div>}
          </div>
        </div>

        <div className="rotulo-secao mb-2">Produção por produto</div>
        <div className="d-flex flex-column gap-3">
          {ordem.itens.map((item, indice) => {
            const produzido = vivo.produzidoPorItem[indice] ?? 0;
            return (
              <div key={item.produto}>
                <div className="d-flex flex-wrap justify-content-between align-items-baseline column-gap-3 texto-pequeno mb-1">
                  <span className="fw-semibold texto-choco">
                    <span className="codigo me-2">{item.produto}</span>
                    {item.descricao}
                  </span>
                  <span className="mono text-nowrap">
                    {formatarInteiro(produzido)} / {formatarInteiro(item.planejado)} un.
                  </span>
                </div>
                <Progresso valor={item.planejado > 0 ? produzido / item.planejado : 0} classe={natal ? "natal" : ""} />
                <div className="d-flex justify-content-between texto-minimo mt-1">
                  <span className="texto-sucesso fw-semibold">Produzido: {formatarInteiro(produzido)} un.</span>
                  <span className="texto-suave fw-semibold">Pendente: {formatarInteiro(item.planejado - produzido)} un.</span>
                </div>
              </div>
            );
          })}
        </div>

        {ordem.capacidadeDiaMs > 0 && (
          <>
            <div className="d-flex justify-content-between mono texto-pequeno mt-3 mb-1">
              <span>Uso da máquina hoje</span>
              <span>
                {formatarHoras(vivo.usoHojeMs)} de {formatarHoras(ordem.capacidadeDiaMs)}
              </span>
            </div>
            <Progresso
              valor={vivo.usoHojeMs / ordem.capacidadeDiaMs}
              classe={`fino ${vivo.esgotadaHoje ? "perigo" : ""}`}
            />
          </>
        )}

        {semCapacidade && (
          <div className="alert alert-info d-flex gap-2 texto-pequeno mt-3 mb-0 py-2">
            <i className="bi bi-moon-stars" />
            <span>
              A máquina atingiu as {formatarHoras(ordem.capacidadeDiaMs)} de capacidade de hoje e a produção foi pausada
              automaticamente.
              {emProducao ? " O restante da OP" : " A OP"} continua no próximo dia, quando o técnico clicar em{" "}
              {emProducao ? "Retomar Produção" : "Iniciar Produção"}.
            </span>
          </div>
        )}

        {bloqueada && (
          <div className="alert alert-warning d-flex gap-2 texto-pequeno mt-3 mb-0 py-2">
            <i className="bi bi-wrench-adjustable" />
            <span>
              Recurso indisponível: {ordem.indisponiveis.join(", ")}. Ative o recurso na tela Recursos para{" "}
              {emProducao ? "retomar" : "iniciar"} a produção.
            </span>
          </div>
        )}

        <hr className="my-3" />
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-contorno"
            disabled={emProducao || bloqueada || semCapacidade || pendente}
            onClick={() => executar(() => iniciarProducao(ordem.numero), `${ordem.numero} iniciada. Estoque baixado.`)}
          >
            <i className="bi bi-play me-2" />
            Iniciar Produção
          </button>
          {emProducao && !vivo.emExecucao ? (
            <button
              type="button"
              className="btn btn-parada"
              disabled={bloqueada || semCapacidade || pendente}
              onClick={() => executar(() => retomarProducao(ordem.numero), `${LINHAS[ordem.linha]} retomada.`)}
            >
              <i className="bi bi-play-circle me-2" />
              Retomar Produção
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-parada"
              disabled={!emProducao || pendente}
              onClick={() => executar(() => registrarParada(ordem.numero), `Parada registrada na ${LINHAS[ordem.linha]}.`)}
            >
              <i className="bi bi-pause-circle me-2" />
              Registrar Parada de Linha
            </button>
          )}
          <button
            type="button"
            className="btn btn-concluir"
            disabled={!emProducao || pendente}
            onClick={() => setConfirmando(true)}
          >
            <i className="bi bi-check-circle me-2" />
            Concluir Programação
          </button>
        </div>
      </div>

      <Modal
        aberto={confirmando}
        titulo={`Concluir ${ordem.numero}`}
        aoFechar={() => setConfirmando(false)}
        rodape={
          <>
            <button type="button" className="btn btn-contorno" onClick={() => setConfirmando(false)}>
              Voltar
            </button>
            <button
              type="button"
              className="btn btn-concluir"
              disabled={pendente}
              onClick={() =>
                executar(
                  () => concluirProducao(ordem.numero),
                  `${ordem.numero} concluída. Pedidos atendidos.`,
                  () => setConfirmando(false),
                )
              }
            >
              Concluir
            </button>
          </>
        }
      >
        A OP será concluída com toda a quantidade planejada ({formatarInteiro(ordem.planejado)} un.) e os pedidos
        vinculados passam para <strong>atendido</strong>.
      </Modal>
    </section>
  );
}
