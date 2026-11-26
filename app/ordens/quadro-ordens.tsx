"use client";

import { useState } from "react";
import { ImportarJson } from "@/components/importar-json";
import { Modal } from "@/components/modal";
import { Progresso } from "@/components/progresso";
import { useAcao } from "@/components/usar-acao";
import { useAvisos } from "@/components/avisos";
import { CartaoOrdemProducao } from "@/app/ordens/cartao-ordem";
import { DetalhesOrdem } from "@/app/ordens/detalhes-ordem";
import { cancelarOrdem, desprogramarOrdem, programarOrdem } from "@/lib/acoes/ordens";
import {
  diasUteisDaSemana,
  formatarDiaMes,
  formatarIntervaloSemana,
  nomeDia,
  somarDias,
} from "@/lib/datas";
import { formatarPercentual } from "@/lib/formato";
import { LINHAS, STATUS_RECURSO } from "@/lib/rotulos";
import type { CartaoOrdem, MaquinaNoQuadro } from "@/lib/paineis";

type PropriedadesQuadro = {
  hoje: string;
  semanaInicial: string;
  planejadas: CartaoOrdem[];
  programadas: CartaoOrdem[];
  ocupacao: Record<string, Record<string, number>>;
  maquinas: MaquinaNoQuadro[];
};

const COLUNA_PROGRAMAR = "a-programar";

function aceitaOrdens(maquina: MaquinaNoQuadro): boolean {
  return maquina.status === "disponivel";
}

export function QuadroOrdens({ hoje, semanaInicial, planejadas, programadas, ocupacao, maquinas }: PropriedadesQuadro) {
  const avisar = useAvisos();
  const { pendente, executar } = useAcao();
  const [semana, setSemana] = useState(semanaInicial);
  const [arrastando, setArrastando] = useState<CartaoOrdem | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  const [detalhes, setDetalhes] = useState<CartaoOrdem | null>(null);
  const [cancelando, setCancelando] = useState<CartaoOrdem | null>(null);

  const dias = diasUteisDaSemana(semana);
  const todas = [...planejadas, ...programadas];
  const linhasDisponiveis = new Set(maquinas.filter(aceitaOrdens).map((maquina) => maquina.linha));

  function iniciarArraste(evento: React.DragEvent, cartao: CartaoOrdem) {
    evento.dataTransfer.setData("text/plain", cartao.numero);
    evento.dataTransfer.effectAllowed = "move";
    setArrastando(cartao);
  }

  function encerrarArraste() {
    setArrastando(null);
    setAlvo(null);
  }

  function aoSoltarNoDia(evento: React.DragEvent, maquina: MaquinaNoQuadro, dia: string) {
    evento.preventDefault();
    const cartao = todas.find((item) => item.numero === evento.dataTransfer.getData("text/plain"));
    encerrarArraste();
    if (!cartao) return;
    const linha = maquina.linha;
    if (!aceitaOrdens(maquina)) {
      avisar("erro", `A máquina ${maquina.codigo} · ${maquina.descricao} não está disponível para receber OPs.`);
      return;
    }
    if (cartao.linha !== linha) {
      avisar("erro", `A ${cartao.numero} pertence à ${LINHAS[cartao.linha]}.`);
      return;
    }
    if (cartao.status === "liberada" && cartao.inicio === dia && cartao.maquina === maquina.codigo) return;
    executar(
      () => programarOrdem(cartao.numero, maquina.codigo, dia),
      `${cartao.numero} programada para ${formatarDiaMes(dia)} na máquina ${maquina.codigo} · ${maquina.descricao}.`,
    );
  }

  function aoSoltarEmProgramar(evento: React.DragEvent) {
    evento.preventDefault();
    const cartao = todas.find((item) => item.numero === evento.dataTransfer.getData("text/plain"));
    encerrarArraste();
    if (!cartao || cartao.status !== "liberada") return;
    executar(() => desprogramarOrdem(cartao.numero), `${cartao.numero} voltou para "A programar".`);
  }

  function aoPassarSobreDia(evento: React.DragEvent, maquina: MaquinaNoQuadro, dia: string) {
    if (!arrastando || arrastando.linha !== maquina.linha || !aceitaOrdens(maquina) || dia < hoje) return;
    evento.preventDefault();
    evento.dataTransfer.dropEffect = "move";
    setAlvo(`${maquina.codigo}-${dia}`);
  }

  const acoesCartao = {
    aoArrastar: iniciarArraste,
    aoSoltar: encerrarArraste,
    aoDetalhar: setDetalhes,
    aoCancelar: setCancelando,
    aoDesprogramar: (cartao: CartaoOrdem) =>
      executar(() => desprogramarOrdem(cartao.numero), `${cartao.numero} voltou para "A programar".`),
  };

  return (
    <>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina">Ordens de Produção</h1>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="d-flex align-items-center gap-1 cartao px-2 py-1">
            <button type="button" className="btn-icone border-0" aria-label="Semana anterior" onClick={() => setSemana(somarDias(semana, -7))}>
              <i className="bi bi-chevron-left" />
            </button>
            <span className="mono texto-pequeno fw-semibold px-1 text-nowrap">
              <i className="bi bi-calendar3 me-2 texto-caramelo" />
              {formatarIntervaloSemana(semana)}
            </span>
            <button type="button" className="btn-icone border-0" aria-label="Próxima semana" onClick={() => setSemana(somarDias(semana, 7))}>
              <i className="bi bi-chevron-right" />
            </button>
          </div>
          {semana !== semanaInicial && (
            <button type="button" className="chip" onClick={() => setSemana(semanaInicial)}>
              Semana atual
            </button>
          )}
          <ImportarJson tipo="ordens_producao" rotulo="Importar ordens" arquivo="ordens_producao.json" />
        </div>
      </div>

      <div className="row g-3 g-lg-4">
        <div className="col-lg-3">
          <section className="cartao h-100 d-flex flex-column">
            <div className="cartao-cabecalho flex-nowrap">
              <div>
                <h2 className="cartao-titulo">A programar</h2>
                <p className="cartao-subtitulo">Arraste a OP para um dia da sua linha</p>
              </div>
              <span className="selo selo-regular">{planejadas.length}</span>
            </div>
            <div
              className={`coluna-programar flex-grow-1 d-flex flex-column gap-2 p-3${alvo === COLUNA_PROGRAMAR ? " alvo" : ""}`}
              onDragOver={(evento) => {
                if (arrastando?.status !== "liberada") return;
                evento.preventDefault();
                setAlvo(COLUNA_PROGRAMAR);
              }}
              onDragLeave={() => setAlvo(null)}
              onDrop={aoSoltarEmProgramar}
            >
              {planejadas.length === 0 && (
                <div className="vazio">
                  <i className="bi bi-check2-all" />
                  Nenhuma OP aguardando programação. Gere OPs na tela de Pedidos.
                </div>
              )}
              {planejadas.map((cartao) => (
                <CartaoOrdemProducao
                  key={cartao.numero}
                  cartao={cartao}
                  arrastando={arrastando?.numero === cartao.numero}
                  aviso={linhasDisponiveis.has(cartao.linha) ? undefined : `Sem máquina disponível na ${LINHAS[cartao.linha]}`}
                  {...acoesCartao}
                />
              ))}
            </div>
          </section>
        </div>

        <div className="col-lg-9">
          <section className="cartao">
            <div className="cartao-cabecalho">
              <div>
                <h2 className="cartao-titulo">Quadro semanal</h2>
                <p className="cartao-subtitulo">
                  {maquinas.length} {maquinas.length === 1 ? "máquina" : "máquinas"} · capacidade diária limitada pelo recurso
                  gargalo
                </p>
              </div>
              <div className="d-flex gap-3 texto-pequeno texto-suave">
                <span>
                  <span className="legenda me-1" /> Regular
                </span>
                <span>
                  <span className="legenda natal me-1" /> Natal
                </span>
              </div>
            </div>
            <div className={`quadro-rolagem${pendente ? " opacity-75" : ""}`}>
              <div className="quadro">
                <div />
                {dias.map((dia) => (
                  <div key={dia} className={`quadro-dia${dia === hoje ? " hoje" : dia < hoje ? " passado" : ""}`}>
                    {nomeDia(dia)} {dia.slice(8)}
                  </div>
                ))}
                {maquinas.length === 0 && (
                  <div className="vazio quadro-vazio">
                    <i className="bi bi-gear" />
                    Nenhuma máquina cadastrada. Importe o <strong>recursos.json</strong> na tela Recursos para criar as
                    linhas do quadro.
                  </div>
                )}
                {maquinas.map((maquina) => (
                  <LinhaDoQuadro
                    key={maquina.codigo}
                    maquina={maquina}
                    dias={dias}
                    hoje={hoje}
                    alvo={alvo}
                    arrastando={arrastando}
                    programadas={programadas}
                    ocupacao={ocupacao[maquina.codigo] ?? {}}
                    acoesCartao={acoesCartao}
                    aoPassarSobre={aoPassarSobreDia}
                    aoSair={() => setAlvo(null)}
                    aoSoltarNoDia={aoSoltarNoDia}
                  />
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>

      <DetalhesOrdem cartao={detalhes} aoFechar={() => setDetalhes(null)} />

      <Modal
        aberto={cancelando !== null}
        titulo={`Cancelar ${cancelando?.numero ?? ""}`}
        aoFechar={() => setCancelando(null)}
        rodape={
          <>
            <button type="button" className="btn btn-contorno" onClick={() => setCancelando(null)}>
              Voltar
            </button>
            <button
              type="button"
              className="btn btn-perigo"
              disabled={pendente}
              onClick={() =>
                cancelando &&
                executar(
                  () => cancelarOrdem(cancelando.numero),
                  `${cancelando.numero} cancelada e reserva de estoque estornada.`,
                  () => setCancelando(null),
                )
              }
            >
              Cancelar OP
            </button>
          </>
        }
      >
        A reserva de estoque da OP será estornada e os pedidos{" "}
        <strong>{cancelando?.pedidos.join(", ") || "vinculados"}</strong> voltam a ficar pendentes sem OP. Confirma?
      </Modal>
    </>
  );
}

type PropriedadesLinha = {
  maquina: MaquinaNoQuadro;
  dias: string[];
  hoje: string;
  alvo: string | null;
  arrastando: CartaoOrdem | null;
  programadas: CartaoOrdem[];
  ocupacao: Record<string, number>;
  acoesCartao: Omit<React.ComponentProps<typeof CartaoOrdemProducao>, "cartao" | "arrastando">;
  aoPassarSobre: (evento: React.DragEvent, maquina: MaquinaNoQuadro, dia: string) => void;
  aoSair: () => void;
  aoSoltarNoDia: (evento: React.DragEvent, maquina: MaquinaNoQuadro, dia: string) => void;
};

function LinhaDoQuadro({
  maquina,
  dias,
  hoje,
  alvo,
  arrastando,
  programadas,
  ocupacao,
  acoesCartao,
  aoPassarSobre,
  aoSair,
  aoSoltarNoDia,
}: PropriedadesLinha) {
  const ativa = aceitaOrdens(maquina);
  const daLinha = programadas.filter((cartao) => cartao.maquina === maquina.codigo);
  const estado =
    maquina.status !== "disponivel"
      ? { texto: STATUS_RECURSO[maquina.status], ponto: maquina.status === "manutencao" ? "perigo" : "inativo" }
      : maquina.avisos.length > 0
        ? { texto: `${maquina.avisos.join(", ")} indisponível`, ponto: "parado" }
        : { texto: STATUS_RECURSO.disponivel, ponto: "" };

  return (
    <>
      <div className={`quadro-linha ${maquina.linha}${ativa ? "" : " desativada"}`}>
        <span className="mono texto-minimo texto-suave">{maquina.codigo}</span>
        <strong className="quadro-linha-nome">{maquina.descricao}</strong>
        <span className={`selo selo-${maquina.linha} align-self-start`}>{LINHAS[maquina.linha]}</span>
        <span className="estado-maquina">
          <span className={`ponto ${estado.ponto}`} />
          {estado.texto}
        </span>
      </div>
      {dias.map((dia) => {
        const doDia = daLinha.filter((cartao) => cartao.inicio === dia);
        const continuacoes = daLinha.filter((cartao) => cartao.inicio < dia && cartao.porDia[dia] !== undefined);
        const uso = ocupacao[dia] ?? 0;
        const livre = doDia.length === 0 && continuacoes.length === 0;
        const classes = [
          "celula",
          ativa ? (livre ? "livre" : "ocupada") : "desativada",
          dia < hoje ? "passada" : "",
          alvo === `${maquina.codigo}-${dia}` ? "alvo" : "",
          arrastando && (arrastando.linha !== maquina.linha || !ativa) ? "bloqueada" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={dia}
            className={classes}
            onDragOver={(evento) => aoPassarSobre(evento, maquina, dia)}
            onDragLeave={aoSair}
            onDrop={(evento) => aoSoltarNoDia(evento, maquina, dia)}
          >
            {continuacoes.map((cartao) => (
              <CartaoOrdemProducao
                key={cartao.numero}
                cartao={cartao}
                dia={dia}
                continuacao
                arrastando={false}
                {...acoesCartao}
              />
            ))}
            {doDia.map((cartao) => (
              <CartaoOrdemProducao
                key={cartao.numero}
                cartao={cartao}
                dia={dia}
                arrastando={arrastando?.numero === cartao.numero}
                {...acoesCartao}
              />
            ))}
            {livre && (
              <div className="celula-aviso">
                {!ativa
                  ? STATUS_RECURSO[maquina.status]
                  : arrastando?.linha === maquina.linha && dia >= hoje
                    ? "+ Alocar OP"
                    : "Livre"}
              </div>
            )}
            {uso > 0 && (
              <div className="ocupacao mt-auto">
                <div className="d-flex justify-content-between mb-1">
                  <span>Ocupação</span>
                  <span className="fw-semibold">{formatarPercentual(uso)}</span>
                </div>
                <Progresso valor={uso} classe={`fino${maquina.linha === "natal" ? " natal" : ""}`} />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

