import type { Metadata } from "next";
import Link from "next/link";
import { CartaoProducao } from "@/app/producao/cartao-producao";
import { carregarBase } from "@/lib/consultas";
import { formatarData } from "@/lib/datas";
import { formatarInteiro } from "@/lib/formato";
import { montarProducao } from "@/lib/paineis";
import { LINHAS, STATUS_RECURSO } from "@/lib/rotulos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Produção" };

export default async function PaginaProducao() {
  const { linhas, fila } = montarProducao(await carregarBase());

  return (
    <>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina">Produção</h1>
      </div>

      <div className="row g-3 g-lg-4">
        <div className="col-lg-8 d-flex flex-column gap-3 gap-lg-4">
          {linhas.length === 0 && (
            <section className="cartao vazio">
              <i className="bi bi-gear" />
              Nenhuma máquina ativa cadastrada. Importe o <strong>recursos.json</strong> na tela Recursos.
            </section>
          )}
          {linhas.map(({ maquina, ordem }) =>
            ordem ? (
              <CartaoProducao key={`${maquina.codigo}-${ordem.numero}`} ordem={ordem} />
            ) : maquina.status === "manutencao" ? (
              <section key={maquina.codigo} className="cartao cartao-producao manutencao vazio">
                <i className="bi bi-wrench-adjustable" />
                <span className="selo selo-perigo mb-2">{STATUS_RECURSO.manutencao}</span>
                <div>
                  A máquina{" "}
                  <strong>
                    {maquina.codigo} · {maquina.descricao}
                  </strong>{" "}
                  ({LINHAS[maquina.linha]}) está em manutenção e não pode receber nem produzir OPs. Ative a máquina na tela
                  Recursos para voltar a usá-la.
                </div>
              </section>
            ) : (
              <section
                key={maquina.codigo}
                className={`cartao cartao-producao${maquina.linha === "natal" ? " natal" : ""} vazio`}
              >
                <i className="bi bi-calendar-x" />
                Nenhuma OP programada para a máquina{" "}
                <strong>
                  {maquina.codigo} · {maquina.descricao}
                </strong>{" "}
                ({LINHAS[maquina.linha]}). Programe uma OP no quadro de Ordens de Produção.
              </section>
            ),
          )}
        </div>

        <div className="col-lg-4">
          <section className="cartao p-4">
            <h2 className="cartao-titulo mb-3">Próxima programação</h2>
            {fila.length === 0 ? (
              <p className="texto-pequeno texto-suave mb-3">Nenhuma outra OP programada.</p>
            ) : (
              <div className="d-flex flex-column gap-2 mb-3">
                {fila.map((item) => (
                  <div key={item.numero} className={`item-fila${item.linha === "regular" ? " regular" : ""}`}>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="mono texto-pequeno texto-suave">
                        {item.numero}
                        {item.maquina && ` · ${item.maquina}`}
                      </span>
                      <span className={`selo selo-${item.linha}`}>{LINHAS[item.linha]}</span>
                    </div>
                    <div className="fw-semibold texto-choco texto-pequeno">{item.produtos.join(" + ")}</div>
                    <div className="d-flex justify-content-between texto-pequeno texto-suave mt-1">
                      <span>Início previsto</span>
                      <span className="mono">
                        {formatarData(item.inicio)} · {formatarInteiro(item.quantidade)} un.
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Link href="/ordens" className="d-block text-center texto-pequeno fw-semibold text-decoration-none">
              Ver quadro completo <i className="bi bi-chevron-right" />
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
