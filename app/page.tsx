import type { Metadata } from "next";
import Link from "next/link";
import { CartaoEmProducao } from "@/components/cartao-em-producao";
import { Progresso } from "@/components/progresso";
import { carregarBase } from "@/lib/consultas";
import { formatarData, formatarDiaMes } from "@/lib/datas";
import { formatarInteiro, formatarPercentual, formatarQuantidade } from "@/lib/formato";
import { montarVisaoGeral } from "@/lib/paineis";
import { LINHAS } from "@/lib/rotulos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Visão Geral" };

export default async function PaginaVisaoGeral() {
  const { prazo, aguardando, criticos, emProducao, alertas, entregas } = montarVisaoGeral(await carregarBase());
  const fracaoProduzida = prazo.demanda > 0 ? prazo.produzido / prazo.demanda : 0;
  const urgentes = entregas.filter((entrega) => entrega.urgente).length;

  return (
    <>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina">Visão Geral</h1>
      </div>

      <div className="row g-3 g-lg-4 mb-4">
        <div className="col-lg-5">
          <section className="cartao cartao-destaque h-100 p-4">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <span className="rotulo-secao">Prazo de Natal</span>
              <span className="cronometro">
                <i className="bi bi-calendar-event" />
                faturamento até {formatarData(prazo.data)}
              </span>
            </div>
            {prazo.encerrado ? (
              <div className="numero-grande">Encerrado</div>
            ) : (
              <div className="d-flex align-items-baseline gap-2">
                <span className="numero-grande">{prazo.dias}</span>
                <span className="fw-semibold">{prazo.dias === 1 ? "dia restante" : "dias restantes"}</span>
              </div>
            )}
            <div className="d-flex justify-content-between gap-2 texto-pequeno mt-4 mb-2">
              <span>Volume produzido dos pedidos</span>
              <span className="mono texto-caramelo">
                {formatarInteiro(prazo.produzido)} / {formatarInteiro(prazo.demanda)} un.
              </span>
            </div>
            <Progresso valor={fracaoProduzida} classe="destaque" />
            <div className="row g-0 divisor-destaque mt-4 pt-3">
              <div className="col-4">
                <div className="mono fs-5">{formatarPercentual(fracaoProduzida)}</div>
                <div className="texto-pequeno opacity-75">Produzido</div>
              </div>
              <div className="col-4 divisor-coluna">
                <div className="mono fs-5 texto-caramelo">
                  {String(prazo.ordensAbertas).padStart(2, "0")}
                </div>
                <div className="texto-pequeno opacity-75">OPs não concluídas</div>
              </div>
              <div className="col-4 divisor-coluna">
                <div className="mono fs-5">{formatarInteiro(Math.max(0, prazo.demanda - prazo.produzido))}</div>
                <div className="texto-pequeno opacity-75">un. a produzir</div>
              </div>
            </div>
          </section>
        </div>

        <div className="col-md-6 col-lg">
          <section className="cartao h-100 p-4 d-flex flex-column">
            <span className="rotulo-secao">Pedidos aguardando OP</span>
            <div className="metrica-valor mt-2">{String(aguardando.total).padStart(2, "0")}</div>
            <p className="texto-pequeno texto-suave mb-3">
              pedidos pendentes sem OP · {formatarInteiro(aguardando.volume)} un.
            </p>
            <div className="d-flex flex-column gap-2 mt-auto">
              {(["regular", "natal"] as const).map((linha) => (
                <div key={linha} className="d-flex justify-content-between align-items-center gap-2 texto-pequeno">
                  <span className={`selo selo-${linha}`}>{LINHAS[linha]}</span>
                  <span className="mono">
                    {aguardando.porLinha[linha].pedidos} ped. · {formatarInteiro(aguardando.porLinha[linha].volume)} un.
                  </span>
                </div>
              ))}
              <Link href="/pedidos" className="texto-pequeno fw-semibold mt-2 text-decoration-none">
                Selecionar pedidos e gerar OP <i className="bi bi-arrow-right" />
              </Link>
            </div>
          </section>
        </div>

        <div className="col-md-6 col-lg">
          <section className="cartao h-100 p-4 d-flex flex-column">
            <div className="d-flex justify-content-between align-items-start">
              <span className="rotulo-secao">Materiais críticos</span>
              {criticos.total > 0 && <span className="ponto parado" />}
            </div>
            <div className={`metrica-valor mt-2${criticos.total > 0 ? " texto-perigo" : ""}`}>
              {String(criticos.total).padStart(2, "0")}
            </div>
            <p className="texto-pequeno texto-suave mb-3">abaixo do mínimo ou sem saldo para os pedidos</p>
            <div className="mt-auto">
              {criticos.pior?.tipo === "falta" && (
                <div className="texto-pequeno">
                  <div className="fw-semibold texto-choco">{criticos.pior.falta.descricao}</div>
                  <div className="texto-suave">
                    faltam {formatarQuantidade(criticos.pior.falta.falta, criticos.pior.falta.unidade_medida)}
                    {criticos.pior.falta.prazo_reposicao_dias !== null &&
                      ` · reposição em ${criticos.pior.falta.prazo_reposicao_dias} dias`}
                  </div>
                </div>
              )}
              {criticos.pior?.tipo === "minimo" && (
                <div className="texto-pequeno">
                  <div className="fw-semibold texto-choco">{criticos.pior.descricao}</div>
                  <div className="texto-suave">
                    {formatarQuantidade(criticos.pior.disponivel, criticos.pior.unidade_medida)} de mínimo{" "}
                    {formatarQuantidade(criticos.pior.minimo, criticos.pior.unidade_medida)}
                    {criticos.pior.prazo_reposicao_dias !== null &&
                      ` · reposição em ${criticos.pior.prazo_reposicao_dias} dias`}
                  </div>
                </div>
              )}
              {!criticos.pior && <div className="texto-pequeno texto-sucesso fw-semibold">Estoque em dia.</div>}
              <Link href="/estoque" className="texto-pequeno fw-semibold d-inline-block mt-2 text-decoration-none">
                Ver estoque <i className="bi bi-arrow-right" />
              </Link>
            </div>
          </section>
        </div>
      </div>

      <section className="cartao mb-4">
        <div className="cartao-cabecalho">
          <div className="d-flex align-items-center gap-3">
            <span className={`ponto${emProducao.some((item) => item.ordem) ? "" : " inativo"}`} />
            <div>
              <h2 className="cartao-titulo">Em Produção</h2>
              <p className="cartao-subtitulo">
                {emProducao.length > 0
                  ? emProducao.map(({ maquina }) => `${maquina.descricao} (${LINHAS[maquina.linha]})`).join(" e ")
                  : "Nenhuma máquina ativa cadastrada"}
              </p>
            </div>
          </div>
          <Link href="/producao" className="btn btn-contorno">
            <i className="bi bi-activity me-2" />
            Ir para Produção
            <i className="bi bi-chevron-right ms-2" />
          </Link>
        </div>
        <div className="cartao-corpo">
          {emProducao.length === 0 ? (
            <div className="vazio">
              <i className="bi bi-gear" />
              Importe o <strong>recursos.json</strong> na tela Recursos para cadastrar as máquinas das linhas.
            </div>
          ) : (
            <div className="row g-3">
              {emProducao.map(({ maquina, ordem }) => (
                <div key={maquina.codigo} className="col-md-6">
                  {ordem ? (
                    <CartaoEmProducao ordem={ordem} />
                  ) : (
                    <div className="cartao-ordem-viva h-100 vazio d-flex flex-column justify-content-center">
                      <i className={`bi ${maquina.status === "manutencao" ? "bi-wrench-adjustable" : "bi-pause-circle"}`} />
                      {maquina.status === "manutencao"
                        ? `${maquina.codigo} · ${maquina.descricao} em manutenção.`
                        : `Nenhuma OP em produção na ${maquina.codigo} · ${maquina.descricao}.`}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="row g-3 g-lg-4">
        <div className="col-lg-8">
          <section className="cartao h-100">
            <div className="cartao-cabecalho">
              <div>
                <h2 className="cartao-titulo">Alertas de abastecimento</h2>
                <p className="cartao-subtitulo">Materiais que faltam para os pedidos pendentes sem OP (perda incluída)</p>
              </div>
              {alertas.length > 0 && <span className="selo selo-perigo">{alertas.length} em falta</span>}
            </div>
            {alertas.length === 0 ? (
              <div className="vazio">
                <i className="bi bi-check2-circle" />O saldo livre cobre todos os pedidos pendentes.
              </div>
            ) : (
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
                    {alertas.map((falta) => (
                      <tr key={falta.material}>
                        <td>
                          <div className="fw-semibold texto-choco">{falta.descricao}</div>
                          <div className="mono texto-suave texto-pequeno">{falta.material}</div>
                        </td>
                        <td className="mono">{formatarQuantidade(falta.saldo_livre, falta.unidade_medida)}</td>
                        <td className="mono">{formatarQuantidade(falta.necessidade, falta.unidade_medida)}</td>
                        <td className="mono fw-semibold texto-perigo">
                          {formatarQuantidade(falta.falta, falta.unidade_medida)}
                        </td>
                        <td className="mono">
                          {falta.prazo_reposicao_dias === null ? "—" : `${falta.prazo_reposicao_dias} dias`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="col-lg-4">
          <section className="cartao h-100">
            <div className="cartao-cabecalho">
              <div>
                <h2 className="cartao-titulo">Próximas entregas</h2>
                <p className="cartao-subtitulo">Compromissos nas próximas 72 horas</p>
              </div>
              {urgentes > 0 && (
                <span className="selo selo-urgente">
                  {urgentes} {urgentes === 1 ? "urgente" : "urgentes"}
                </span>
              )}
            </div>
            {entregas.length === 0 ? (
              <div className="vazio">
                <i className="bi bi-truck" />
                Nenhuma entrega prevista para os próximos 3 dias.
              </div>
            ) : (
              <div className="lista-entregas">
                {entregas.map((entrega) => (
                  <div key={entrega.numero} className={`d-flex gap-3 px-3 py-3${entrega.urgente ? " urgente" : ""}`}>
                    <div className="mono fw-semibold texto-choco text-nowrap coluna-data">
                      {formatarDiaMes(entrega.data_entrega)}
                      {entrega.urgente && <i className="bi bi-fire ms-1 icone-urgente" />}
                    </div>
                    <div className="flex-grow-1 min-w-0">
                      <div className="d-flex flex-wrap gap-1 mb-1">
                        <span className="codigo">{entrega.numero}</span>
                        <span className={`selo selo-${entrega.situacao.tom}`}>{entrega.situacao.rotulo}</span>
                        {entrega.atrasado && <span className="selo selo-perigo">Atrasado</span>}
                      </div>
                      <div className="fw-semibold texto-choco">{entrega.cliente}</div>
                      <div className="texto-pequeno texto-suave text-truncate">
                        {entrega.produto} · {formatarInteiro(entrega.quantidade)} un.
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
