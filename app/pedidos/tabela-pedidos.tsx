"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import type { StatusPedido } from "@prisma/client";
import { ImportarJson } from "@/components/importar-json";
import { MenuAcoes } from "@/components/menu-acoes";
import { Modal } from "@/components/modal";
import { useAcao } from "@/components/usar-acao";
import { useAvisos } from "@/components/avisos";
import { FormularioPedido } from "@/app/pedidos/formulario-pedido";
import { cancelarPedido, gerarOrdem, type ResultadoGerarOrdem } from "@/lib/acoes/pedidos";
import { formatarData } from "@/lib/datas";
import { formatarInteiro, formatarQuantidade } from "@/lib/formato";
import { LINHAS, PRIORIDADES } from "@/lib/rotulos";
import type { LinhaPedido, ProdutoOpcao } from "@/lib/paineis";

const FILTROS: { valor: StatusPedido | "todos"; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "pendente", rotulo: "Pendentes" },
  { valor: "em_producao", rotulo: "Em produção" },
  { valor: "atendido", rotulo: "Atendidos" },
  { valor: "cancelado", rotulo: "Cancelados" },
];

export function TabelaPedidos({ pedidos, produtos }: { pedidos: LinhaPedido[]; produtos: ProdutoOpcao[] }) {
  const avisar = useAvisos();
  const { pendente, executar } = useAcao();
  const [gerando, iniciarGeracao] = useTransition();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<StatusPedido | "todos">("todos");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [resultado, setResultado] = useState<ResultadoGerarOrdem | null>(null);
  const [editando, setEditando] = useState<LinhaPedido | null>(null);
  const [cancelando, setCancelando] = useState<LinhaPedido | null>(null);

  const porNumero = useMemo(() => new Map(pedidos.map((pedido) => [pedido.numero, pedido])), [pedidos]);
  const selecao = selecionados.filter((numero) => porNumero.get(numero)?.selecionavel);
  const linhaSelecionada = selecao.length > 0 ? porNumero.get(selecao[0])?.linha ?? null : null;
  const volumeSelecionado = selecao.reduce((total, numero) => total + (porNumero.get(numero)?.quantidade ?? 0), 0);

  const termo = busca.trim().toLowerCase();
  const visiveis = pedidos.filter(
    (pedido) =>
      (filtro === "todos" || pedido.status === filtro) &&
      (!termo ||
        [pedido.numero, pedido.cliente, pedido.produto, pedido.produtoDescricao].some((valor) =>
          valor.toLowerCase().includes(termo),
        )),
  );

  function alternar(numero: string) {
    setSelecionados((atuais) =>
      atuais.includes(numero) ? atuais.filter((item) => item !== numero) : [...atuais, numero],
    );
  }

  function gerar() {
    iniciarGeracao(async () => {
      const retorno = await gerarOrdem(selecao);
      if (retorno.ok || retorno.faltas) setResultado(retorno);
      else avisar("erro", retorno.erro);
      if (retorno.ok) setSelecionados([]);
    });
  }

  return (
    <>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina">Pedidos</h1>
        <div className="d-flex flex-wrap gap-2">
          <ImportarJson tipo="pedidos" rotulo="Importar pedidos" arquivo="pedidos.json" />
          <button type="button" className="btn btn-choco" disabled={selecao.length === 0 || gerando} onClick={gerar}>
            {gerando ? (
              <span className="spinner-border spinner-border-sm me-2" />
            ) : (
              <i className="bi bi-boxes me-2" />
            )}
            Gerar OP{selecao.length > 0 ? ` (${selecao.length})` : ""}
          </button>
        </div>
      </div>

      <section className="cartao">
        <div className="barra-ferramentas">
          <div className="busca">
            <i className="bi bi-search" />
            <input
              type="search"
              className="form-control"
              placeholder="Buscar pedido, cliente ou produto"
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
            />
          </div>
          <div className="chips">
            <i className="bi bi-funnel texto-suave me-1" />
            {FILTROS.map((opcao) => (
              <button
                key={opcao.valor}
                type="button"
                className={`chip${filtro === opcao.valor ? " ativo" : ""}`}
                onClick={() => setFiltro(opcao.valor)}
              >
                {opcao.rotulo}
              </button>
            ))}
          </div>
        </div>

        {pedidos.length === 0 ? (
          <div className="vazio">
            <i className="bi bi-inbox" />
            Nenhum pedido cadastrado. Use <strong>Importar pedidos</strong> para enviar o arquivo pedidos.json.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table tabela">
              <thead>
                <tr>
                  <th className="coluna-selecao" aria-label="Selecionar" />
                  <th>Pedido</th>
                  <th>Cliente</th>
                  <th>Produto / Linha</th>
                  <th className="text-center">Quantidade</th>
                  <th className="text-center">Entrega</th>
                  <th className="text-center">Prioridade</th>
                  <th className="text-center">OP</th>
                  <th className="text-center">Situação</th>
                  <th className="text-center">Ações</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((pedido) => {
                  const outraLinha = linhaSelecionada !== null && pedido.linha !== linhaSelecionada;
                  const marcado = selecao.includes(pedido.numero);
                  const editavel = pedido.status === "pendente" && !pedido.ordem;
                  return (
                    <tr key={pedido.numero} className={marcado ? "selecionada" : outraLinha ? "desabilitada" : ""}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          aria-label={`Selecionar ${pedido.numero}`}
                          checked={marcado}
                          disabled={!pedido.selecionavel || outraLinha}
                          title={
                            outraLinha
                              ? `Não é possível misturar com a ${LINHAS[linhaSelecionada!]}`
                              : pedido.selecionavel
                                ? undefined
                                : "Só pedidos pendentes sem OP podem ser selecionados"
                          }
                          onChange={() => alternar(pedido.numero)}
                        />
                      </td>
                      <td className="mono texto-pequeno fw-semibold text-nowrap">{pedido.numero}</td>
                      <td className="fw-semibold texto-choco">{pedido.cliente}</td>
                      <td>
                        <div>{pedido.produtoDescricao}</div>
                        <div className="texto-pequeno fw-semibold texto-caramelo-escuro">
                          {pedido.linha ? LINHAS[pedido.linha] : "Sem roteiro"}
                        </div>
                      </td>
                      <td className="mono fw-semibold text-nowrap text-center">{formatarInteiro(pedido.quantidade)} un.</td>
                      <td className="mono texto-pequeno text-nowrap text-center">{formatarData(pedido.data_entrega)}</td>
                      <td className="text-center">
                        <span className={`selo ${pedido.prioridade === "alta" ? "selo-perigo" : "selo-neutro"}`}>
                          {PRIORIDADES[pedido.prioridade]}
                        </span>
                      </td>
                      <td className="mono texto-pequeno text-nowrap text-center">{pedido.ordem ?? "—"}</td>
                      <td className="text-center">
                        <span className={`selo selo-${pedido.situacao.tom}`}>{pedido.situacao.rotulo}</span>
                      </td>
                      <td className="text-center">
                        <div className="d-inline-block">
                          <MenuAcoes
                            icone="bi-three-dots"
                            opcoes={[
                              {
                                rotulo: "Editar pedido",
                                icone: "bi-pencil",
                                desabilitada: !editavel,
                                aoSelecionar: () => setEditando(pedido),
                              },
                              {
                                rotulo: "Cancelar pedido",
                                icone: "bi-x-circle",
                                perigo: true,
                                desabilitada: !editavel,
                                aoSelecionar: () => setCancelando(pedido),
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {visiveis.length === 0 && (
                  <tr>
                    <td colSpan={10} className="vazio">
                      Nenhum pedido encontrado com esses filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="rodape-tabela">
          {selecao.length > 0 && (
            <span>
              {selecao.length} pedido(s) da {LINHAS[linhaSelecionada!]} selecionado(s) · {formatarInteiro(volumeSelecionado)} un.
            </span>
          )}
          <span className="mono ms-auto">{visiveis.length} registro(s)</span>
        </div>
      </section>

      <Modal
        aberto={resultado !== null}
        titulo={resultado?.ok ? `${resultado.numero} gerada` : "Estoque insuficiente"}
        subtitulo={
          resultado?.ok
            ? `${LINHAS[resultado.linha]} · aguardando programação no quadro de Ordens de Produção`
            : "A OP não foi gerada. Reponha os materiais abaixo ou selecione menos pedidos."
        }
        tamanho="lg"
        aoFechar={() => setResultado(null)}
        rodape={
          <>
            <button type="button" className="btn btn-contorno" onClick={() => setResultado(null)}>
              Fechar
            </button>
            {resultado?.ok && (
              <Link href="/ordens" className="btn btn-choco">
                Ir para Ordens de Produção
                <i className="bi bi-arrow-right ms-2" />
              </Link>
            )}
          </>
        }
      >
        {resultado?.ok && (
          <>
            <h3 className="rotulo-secao mb-2">Itens da OP</h3>
            <ul className="list-unstyled mb-4">
              {resultado.itens.map((item) => (
                <li key={item.produto} className="d-flex justify-content-between border-bottom py-2">
                  <span>
                    <span className="codigo me-2">{item.produto}</span>
                    {item.descricao}
                  </span>
                  <span className="mono fw-semibold">{formatarInteiro(item.quantidade)} un.</span>
                </li>
              ))}
            </ul>
            <h3 className="rotulo-secao mb-2">Estoque reservado (com perda)</h3>
            <div className="table-responsive">
              <table className="table tabela">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th className="text-end">Reservado</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.reservas.map((reserva) => (
                    <tr key={reserva.material}>
                      <td>
                        <span className="codigo me-2">{reserva.material}</span>
                        {reserva.descricao}
                      </td>
                      <td className="mono text-end">{formatarQuantidade(reserva.quantidade, reserva.unidade_medida)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {resultado && !resultado.ok && resultado.faltas && (
          <div className="table-responsive">
            <table className="table tabela">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Saldo livre</th>
                  <th>Necessidade</th>
                  <th>Falta</th>
                  <th>Reposição</th>
                </tr>
              </thead>
              <tbody>
                {resultado.faltas.map((falta) => (
                  <tr key={falta.material}>
                    <td>
                      <span className="codigo me-2">{falta.material}</span>
                      {falta.descricao}
                    </td>
                    <td className="mono">{formatarQuantidade(falta.saldo_livre, falta.unidade_medida)}</td>
                    <td className="mono">{formatarQuantidade(falta.necessidade, falta.unidade_medida)}</td>
                    <td className="mono fw-semibold texto-perigo">{formatarQuantidade(falta.falta, falta.unidade_medida)}</td>
                    <td className="mono">
                      {falta.prazo_reposicao_dias === null ? "—" : `${falta.prazo_reposicao_dias} dias`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {editando && (
        <FormularioPedido pedido={editando} produtos={produtos} aoFechar={() => setEditando(null)} />
      )}

      <Modal
        aberto={cancelando !== null}
        titulo="Cancelar pedido"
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
                executar(() => cancelarPedido(cancelando.numero), `Pedido ${cancelando.numero} cancelado.`, () =>
                  setCancelando(null),
                )
              }
            >
              Cancelar pedido
            </button>
          </>
        }
      >
        Confirma o cancelamento do pedido <strong>{cancelando?.numero}</strong> de{" "}
        <strong>{cancelando?.cliente}</strong>? Essa ação não pode ser desfeita.
      </Modal>
    </>
  );
}
