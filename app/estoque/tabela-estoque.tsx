"use client";

import { useState } from "react";
import type { TipoMaterial } from "@prisma/client";
import { ImportarJson } from "@/components/importar-json";
import { formatarQuantidade } from "@/lib/formato";
import { TIPOS_MATERIAL } from "@/lib/rotulos";
import type { LinhaEstoque } from "@/lib/paineis";

type Filtro = TipoMaterial | "todos" | "criticos";

const FILTROS: { valor: Filtro; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "materia_prima", rotulo: "Matérias-primas" },
  { valor: "componente", rotulo: "Componentes" },
  { valor: "embalagem", rotulo: "Embalagens" },
  { valor: "criticos", rotulo: "Críticos" },
];

export function TabelaEstoque({ materiais }: { materiais: LinhaEstoque[] }) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const termo = busca.trim().toLowerCase();
  const visiveis = materiais.filter(
    (material) =>
      (filtro === "todos" || (filtro === "criticos" ? material.critico : material.tipo === filtro)) &&
      (!termo ||
        [material.codigo, material.descricao, TIPOS_MATERIAL[material.tipo]].some((valor) =>
          valor.toLowerCase().includes(termo),
        )),
  );

  return (
    <>
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina">Estoque</h1>
        <div className="d-flex flex-wrap gap-2">
          <ImportarJson tipo="materiais" rotulo="Importar materiais" arquivo="materiais.json" />
          <ImportarJson tipo="produtos" rotulo="Importar produtos" arquivo="produtos.json" />
          <ImportarJson tipo="estrutura_produtos" rotulo="Importar estrutura de produtos" arquivo="estrutura_produtos.json" />
          <ImportarJson tipo="estoque" rotulo="Importar estoque" arquivo="estoque.json" />
        </div>
      </div>

      <section className="cartao">
        <div className="barra-ferramentas">
          <div className="busca">
            <i className="bi bi-search" />
            <input
              type="search"
              className="form-control"
              placeholder="Buscar item, código ou tipo"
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

        {materiais.length === 0 ? (
          <div className="vazio">
            <i className="bi bi-archive" />
            Nenhum material cadastrado. Importe <strong>materiais.json</strong> e depois <strong>estoque.json</strong>.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table tabela">
              <thead>
                <tr>
                  <th>Item / insumo</th>
                  <th className="text-center">Tipo</th>
                  <th className="text-center">Estoque físico total</th>
                  <th className="text-center">Saldo reservado</th>
                  <th className="text-center">Saldo livre</th>
                  <th className="text-center">Prazo de reposição</th>
                  <th className="text-center">Estoque mínimo</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((material) => (
                  <tr key={material.codigo}>
                    <td>
                      <div className="fw-semibold texto-choco">{material.descricao}</div>
                      <div className="mono texto-pequeno texto-suave">{material.codigo}</div>
                    </td>
                    <td className="texto-pequeno text-nowrap text-center">{TIPOS_MATERIAL[material.tipo]}</td>
                    {material.fisico === null ? (
                      <>
                        <td className="text-center"><span className="mono texto-suave">—</span></td>
                        <td className="text-center"><span className="mono texto-suave">—</span></td>
                        <td className="text-center"><span className="mono texto-suave">—</span></td>
                      </>
                    ) : (
                      <>
                        <td className="mono fw-semibold text-center">{formatarQuantidade(material.fisico, material.unidade)}</td>
                        <td className="mono texto-suave text-center">{formatarQuantidade(material.reservado ?? 0, material.unidade)}</td>
                        <td className={`mono fw-semibold text-center ${(material.livre ?? 0) <= 0 ? "texto-perigo" : "texto-sucesso"}`}>
                          {formatarQuantidade(material.livre ?? 0, material.unidade)}
                        </td>
                      </>
                    )}
                    <td className="mono texto-pequeno text-center">
                      {material.prazo === null ? <span className="texto-suave">—</span> : `${material.prazo} dias`}
                    </td>
                    <td className="text-nowrap text-center">
                      {material.fisico === null || material.minimo === null ? (
                        <span className="mono texto-suave">—</span>
                      ) : (
                        <span className="d-inline-flex align-items-center gap-2">
                          <span className={`mono fw-semibold${material.critico ? " texto-perigo" : ""}`}>
                            {formatarQuantidade(material.fisico)} / {formatarQuantidade(material.minimo, material.unidade)}
                          </span>
                          {material.critico && <span className="selo selo-perigo">Crítico</span>}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {visiveis.length === 0 && (
                  <tr>
                    <td colSpan={7} className="vazio">
                      Nenhum material encontrado com esses filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        <div className="rodape-tabela">
          <span className="mono ms-auto">{visiveis.length} registro(s)</span>
        </div>
      </section>
    </>
  );
}
