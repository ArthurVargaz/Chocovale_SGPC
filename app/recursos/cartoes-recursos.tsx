"use client";

import { useState } from "react";
import type { TipoRecurso } from "@prisma/client";
import { ImportarJson } from "@/components/importar-json";
import { useAcao } from "@/components/usar-acao";
import { alterarStatusRecurso } from "@/lib/acoes/recursos";
import { LINHAS, STATUS_RECURSO, TIPOS_RECURSO } from "@/lib/rotulos";
import type { RecursoInfo } from "@/lib/tipos";

const ICONES: Record<TipoRecurso, string> = {
  maquina: "bi-gear-wide-connected",
  posto_manual: "bi-tools",
  equipe: "bi-people",
};

const CLASSE_STATUS = {
  disponivel: "selo-ok",
  manutencao: "selo-perigo",
  inativo: "selo-neutro",
} as const;

export function CartoesRecursos({ recursos }: { recursos: RecursoInfo[] }) {
  const { pendente, executar } = useAcao();
  const [emAndamento, setEmAndamento] = useState<string | null>(null);

  function alterar(recurso: RecursoInfo, status: "disponivel" | "manutencao") {
    setEmAndamento(recurso.codigo);
    executar(
      () => alterarStatusRecurso(recurso.codigo, status),
      status === "disponivel"
        ? `${recurso.codigo} · ${recurso.descricao} ativado.`
        : `${recurso.codigo} · ${recurso.descricao} em manutenção.`,
      () => setEmAndamento(null),
    );
  }

  return (
    <>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina">Recursos</h1>
        <ImportarJson tipo="recursos" rotulo="Importar recursos" arquivo="recursos.json" />
      </div>

      {recursos.length === 0 ? (
        <section className="cartao vazio">
          <i className="bi bi-gear" />
          Nenhum recurso cadastrado. Use <strong>Importar recursos</strong> para enviar o arquivo recursos.json.
        </section>
      ) : (
        <div className="row g-3 g-lg-4">
          {recursos.map((recurso) => {
            const ocupado = pendente && emAndamento === recurso.codigo;
            return (
              <div key={recurso.codigo} className="col-md-6 col-xl-4">
                <section className="cartao h-100 p-4 d-flex flex-column">
                  <div className="d-flex align-items-center gap-3">
                    <div className={`icone-caixa${recurso.status === "manutencao" ? " escuro" : ""}`}>
                      <i className={`bi ${ICONES[recurso.tipo]}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="d-flex align-items-center gap-2">
                        <span className="mono texto-pequeno texto-suave">{recurso.codigo}</span>
                        <span className="codigo">{TIPOS_RECURSO[recurso.tipo]}</span>
                      </div>
                      <h2 className="titulo-ordem text-break">{recurso.descricao}</h2>
                    </div>
                  </div>
                  <div className="row g-0 border-top border-bottom my-3 py-3">
                    <div className="col-6">
                      <div className="rotulo-secao">Linha vinculada</div>
                      <div className="fw-semibold texto-choco texto-pequeno">{LINHAS[recurso.linha]}</div>
                    </div>
                    <div className="col-6">
                      <div className="rotulo-secao">Produtividade</div>
                      <div className="mono texto-pequeno">{recurso.capacidade_horas_dia}h / dia</div>
                    </div>
                  </div>
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <span className="rotulo-secao">Status atual</span>
                    <span className={`selo ${CLASSE_STATUS[recurso.status]}`}>{STATUS_RECURSO[recurso.status]}</span>
                  </div>
                  <div className="d-grid gap-2 mt-auto">
                    <button
                      type="button"
                      className="btn btn-contorno"
                      disabled={recurso.status === "disponivel" || ocupado}
                      onClick={() => alterar(recurso, "disponivel")}
                    >
                      <i className="bi bi-play me-2" />
                      Ativar Recurso
                    </button>
                    <button
                      type="button"
                      className="btn btn-contorno"
                      disabled={recurso.status === "manutencao" || ocupado}
                      onClick={() => alterar(recurso, "manutencao")}
                    >
                      Desativar para manutenção
                      <i className="bi bi-wrench ms-2" />
                    </button>
                  </div>
                </section>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
