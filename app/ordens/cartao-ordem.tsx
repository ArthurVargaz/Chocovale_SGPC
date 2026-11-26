"use client";

import { MenuAcoes, type OpcaoMenu } from "@/components/menu-acoes";
import { Progresso } from "@/components/progresso";
import { formatarDiaMes } from "@/lib/datas";
import { formatarInteiro, formatarPercentual } from "@/lib/formato";
import { STATUS_ORDEM } from "@/lib/rotulos";
import type { CartaoOrdem } from "@/lib/paineis";

type PropriedadesCartao = {
  cartao: CartaoOrdem;
  arrastando: boolean;
  aviso?: string;
  dia?: string;
  continuacao?: boolean;
  aoArrastar: (evento: React.DragEvent, cartao: CartaoOrdem) => void;
  aoSoltar: () => void;
  aoDetalhar: (cartao: CartaoOrdem) => void;
  aoCancelar: (cartao: CartaoOrdem) => void;
  aoDesprogramar: (cartao: CartaoOrdem) => void;
};

export function CartaoOrdemProducao({
  cartao,
  arrastando,
  aviso,
  dia,
  continuacao = false,
  aoArrastar,
  aoSoltar,
  aoDetalhar,
  aoCancelar,
  aoDesprogramar,
}: PropriedadesCartao) {
  const movel = cartao.status === "planejada" || cartao.status === "liberada";
  const noDia = dia ? (cartao.porDia[dia] ?? cartao.quantidade) : cartao.quantidade;
  const terminaDepois = cartao.fim > (dia ?? cartao.inicio);
  const opcoes: OpcaoMenu[] = [{ rotulo: "Ver detalhes", icone: "bi-info-circle", aoSelecionar: () => aoDetalhar(cartao) }];
  if (cartao.status === "liberada") {
    opcoes.push({ rotulo: "Voltar para A programar", icone: "bi-arrow-counterclockwise", aoSelecionar: () => aoDesprogramar(cartao) });
  }
  if (movel) {
    opcoes.push({ rotulo: "Cancelar OP", icone: "bi-x-circle", perigo: true, aoSelecionar: () => aoCancelar(cartao) });
  }

  const classes = [
    "cartao-op",
    cartao.linha === "natal" ? "natal" : "",
    continuacao ? "continuacao" : "",
    arrastando ? "arrastando" : "",
    cartao.status === "concluida" ? "concluida" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const produtos = cartao.itens.map((item) => item.descricao).join(" + ");
  const clientes = cartao.clientes.join(", ") || "Ordem para estoque";

  return (
    <div
      className={classes}
      draggable={movel && !continuacao}
      onDragStart={(evento) => aoArrastar(evento, cartao)}
      onDragEnd={aoSoltar}
    >
      <div className="d-flex justify-content-between align-items-center gap-2">
        <span className="numero-op">{cartao.numero}</span>
        <MenuAcoes opcoes={opcoes} icone="bi-three-dots-vertical" />
      </div>
      {continuacao && (
        <div className="texto-minimo texto-suave">
          <i className="bi bi-arrow-return-right me-1" />
          continuação
        </div>
      )}
      <div className="titulo-op" title={produtos}>
        {cartao.itens[0]?.descricao}
      </div>
      {cartao.itens.length > 1 && (
        <div className="texto-minimo fw-semibold texto-caramelo-escuro" title={produtos}>
          + {cartao.itens.length - 1} {cartao.itens.length === 2 ? "produto" : "produtos"}
        </div>
      )}
      <div className="texto-minimo texto-suave text-truncate mt-1" title={clientes}>
        {clientes}
      </div>
      {cartao.status === "planejada" ? (
        <div className="border-top mt-2 pt-2 texto-pequeno">
          <div className="d-flex justify-content-between">
            <span className="rotulo-secao">Quantidade</span>
            <span className="mono fw-semibold">{formatarInteiro(cartao.quantidade)} un.</span>
          </div>
          <div className="d-flex justify-content-between">
            <span className="rotulo-secao">Lote mínimo</span>
            <span className="mono">{formatarInteiro(cartao.loteMinimo)} un.</span>
          </div>
          {aviso && (
            <div className="texto-perigo fw-semibold mt-1">
              <i className="bi bi-exclamation-triangle me-1" />
              {aviso}
            </div>
          )}
        </div>
      ) : (
        <div className="rodape-op">
          <div className="d-flex flex-wrap justify-content-between align-items-baseline column-gap-2">
            <span className="mono fw-semibold texto-choco text-nowrap">{formatarInteiro(noDia)} un.</span>
            {terminaDepois && (
              <span className="texto-minimo texto-suave text-nowrap">até {formatarDiaMes(cartao.fim)}</span>
            )}
          </div>
          {noDia !== cartao.quantidade && (
            <div className="texto-minimo texto-suave">de {formatarInteiro(cartao.quantidade)} un. da OP</div>
          )}
          {cartao.status === "em_producao" && (
            <>
              <div className="d-flex justify-content-between align-items-center texto-minimo mt-2 mb-1">
                <span className="selo selo-producao">{STATUS_ORDEM.em_producao}</span>
                <span className="mono">{formatarPercentual(cartao.progresso)}</span>
              </div>
              <Progresso valor={cartao.progresso} classe={`fino${cartao.linha === "natal" ? " natal" : ""}`} />
            </>
          )}
          {cartao.status === "concluida" && <span className="selo selo-sucesso mt-2">{STATUS_ORDEM.concluida}</span>}
        </div>
      )}
    </div>
  );
}
