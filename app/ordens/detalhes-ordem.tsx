"use client";

import { Modal } from "@/components/modal";
import { formatarData } from "@/lib/datas";
import { formatarInteiro } from "@/lib/formato";
import { LINHAS, PRIORIDADES, STATUS_ORDEM } from "@/lib/rotulos";
import type { CartaoOrdem } from "@/lib/paineis";

export function DetalhesOrdem({ cartao, aoFechar }: { cartao: CartaoOrdem | null; aoFechar: () => void }) {
  const informacoes: [string, string][] = cartao
    ? [
        ["Situação", STATUS_ORDEM[cartao.status]],
        ["Linha", LINHAS[cartao.linha]],
        ["Máquina", cartao.maquina ?? "—"],
        ["Prioridade", PRIORIDADES[cartao.prioridade]],
        ["Emissão", formatarData(cartao.emissao)],
        ["Início previsto", cartao.status === "planejada" ? "—" : formatarData(cartao.inicio)],
        ["Fim previsto", cartao.status === "planejada" ? "—" : formatarData(cartao.fim)],
        ["Conclusão", cartao.conclusao ? formatarData(cartao.conclusao) : "—"],
      ]
    : [];

  return (
    <Modal
      aberto={cartao !== null}
      titulo={cartao?.numero ?? ""}
      subtitulo={cartao?.clientes.join(", ") || undefined}
      tamanho="lg"
      aoFechar={aoFechar}
    >
      {cartao && (
        <>
          <div className="row g-3 mb-4">
            {informacoes.map(([rotulo, valor]) => (
              <div key={rotulo} className="col-6 col-md-3">
                <div className="rotulo-secao">{rotulo}</div>
                <div className="fw-semibold texto-choco">{valor}</div>
              </div>
            ))}
            <div className="col-12">
              <div className="rotulo-secao">Pedidos</div>
              <div className="fw-semibold texto-choco">{cartao.pedidos.join(", ") || "Ordem para estoque"}</div>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table tabela">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th className="text-end">Planejado</th>
                  <th className="text-end">Produzido</th>
                </tr>
              </thead>
              <tbody>
                {cartao.itens.map((item) => (
                  <tr key={item.codigo}>
                    <td>
                      <span className="codigo me-2">{item.codigo}</span>
                      {item.descricao}
                    </td>
                    <td className="mono text-end">{formatarInteiro(item.quantidade_planejada)} un.</td>
                    <td className="mono text-end">{formatarInteiro(item.quantidade_produzida)} un.</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {cartao.observacao && (
            <p className="texto-pequeno texto-suave mt-3 mb-0">
              <i className="bi bi-chat-left-text me-2" />
              {cartao.observacao}
            </p>
          )}
        </>
      )}
    </Modal>
  );
}
