"use client";

import { useState } from "react";
import type { Prioridade } from "@prisma/client";
import { Modal } from "@/components/modal";
import { useAcao } from "@/components/usar-acao";
import { editarPedido } from "@/lib/acoes/pedidos";
import { LINHAS, PRIORIDADES } from "@/lib/rotulos";
import type { LinhaPedido, ProdutoOpcao } from "@/lib/paineis";

type PropriedadesFormulario = {
  pedido: LinhaPedido;
  produtos: ProdutoOpcao[];
  aoFechar: () => void;
};

export function FormularioPedido({ pedido, produtos, aoFechar }: PropriedadesFormulario) {
  const { pendente, executar } = useAcao();
  const [cliente, setCliente] = useState(pedido.cliente);
  const [produto, setProduto] = useState(pedido.produto);
  const [quantidade, setQuantidade] = useState(String(pedido.quantidade));
  const [dataEntrega, setDataEntrega] = useState(pedido.data_entrega);
  const [prioridade, setPrioridade] = useState<Prioridade>(pedido.prioridade);

  const loteMinimo = produtos.find((opcao) => opcao.codigo === produto)?.lote_minimo ?? 1;

  function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    executar(
      () =>
        editarPedido(pedido.numero, {
          cliente,
          produto,
          quantidade: Number(quantidade),
          data_entrega: dataEntrega,
          prioridade,
        }),
      `Pedido ${pedido.numero} atualizado.`,
      aoFechar,
    );
  }

  return (
    <Modal
      aberto
      titulo={`Editar ${pedido.numero}`}
      subtitulo="Só pedidos pendentes sem OP podem ser editados."
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="btn btn-contorno" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="formulario-pedido" className="btn btn-choco" disabled={pendente}>
            {pendente && <span className="spinner-border spinner-border-sm me-2" />}
            Salvar alterações
          </button>
        </>
      }
    >
      <form id="formulario-pedido" className="row g-3" onSubmit={salvar}>
        <div className="col-12">
          <label htmlFor="cliente" className="form-label">
            Cliente
          </label>
          <input
            id="cliente"
            className="form-control"
            required
            value={cliente}
            onChange={(evento) => setCliente(evento.target.value)}
          />
        </div>
        <div className="col-12">
          <label htmlFor="produto" className="form-label">
            Produto
          </label>
          <select
            id="produto"
            className="form-select"
            value={produto}
            onChange={(evento) => setProduto(evento.target.value)}
          >
            {produtos.map((opcao) => (
              <option key={opcao.codigo} value={opcao.codigo}>
                {opcao.codigo} · {opcao.descricao} ({LINHAS[opcao.linha]})
              </option>
            ))}
          </select>
        </div>
        <div className="col-sm-6">
          <label htmlFor="quantidade" className="form-label">
            Quantidade
          </label>
          <input
            id="quantidade"
            type="number"
            className="form-control"
            min={loteMinimo}
            step={1}
            required
            value={quantidade}
            onChange={(evento) => setQuantidade(evento.target.value)}
          />
          <div className="form-text">Lote mínimo: {loteMinimo} un.</div>
        </div>
        <div className="col-sm-6">
          <label htmlFor="entrega" className="form-label">
            Data de entrega
          </label>
          <input
            id="entrega"
            type="date"
            className="form-control"
            min={pedido.data_pedido}
            required
            value={dataEntrega}
            onChange={(evento) => setDataEntrega(evento.target.value)}
          />
        </div>
        <div className="col-12">
          <label htmlFor="prioridade" className="form-label">
            Prioridade
          </label>
          <select
            id="prioridade"
            className="form-select"
            value={prioridade}
            onChange={(evento) => setPrioridade(evento.target.value as Prioridade)}
          >
            {(Object.keys(PRIORIDADES) as Prioridade[]).map((valor) => (
              <option key={valor} value={valor}>
                {PRIORIDADES[valor]}
              </option>
            ))}
          </select>
        </div>
      </form>
    </Modal>
  );
}
