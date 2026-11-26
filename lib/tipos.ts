import type {
  Linha,
  Prioridade,
  StatusOrdem,
  StatusPedido,
  StatusRecurso,
  TipoApontamento,
  TipoMaterial,
  TipoRecurso,
} from "@prisma/client";

type EtapaInfo = {
  sequencia: number;
  recurso: string;
  tempo_unitario_min: number;
};

type ComponenteInfo = {
  material: string;
  quantidade: number;
  perda_percentual: number | null;
};

export type ProdutoInfo = {
  codigo: string;
  descricao: string;
  unidade_medida: string;
  lote_minimo: number;
  ativo: boolean;
  linha: Linha | null;
  roteiro: EtapaInfo[];
  componentes: ComponenteInfo[];
};

export type RecursoInfo = {
  codigo: string;
  descricao: string;
  tipo: TipoRecurso;
  capacidade_horas_dia: number;
  status: StatusRecurso;
  linha: Linha;
};

type EstoqueInfo = {
  quantidade_disponivel: number;
  quantidade_reservada: number;
  estoque_minimo: number;
  data_atualizacao: string;
};

export type MaterialInfo = {
  codigo: string;
  descricao: string;
  tipo: TipoMaterial;
  unidade_medida: string;
  prazo_reposicao_dias: number | null;
  estoque: EstoqueInfo | null;
};

export type PedidoInfo = {
  numero: string;
  cliente: string;
  produto: string;
  quantidade: number;
  data_pedido: string;
  data_entrega: string;
  prioridade: Prioridade;
  status: StatusPedido;
};

type ItemOrdemInfo = {
  produto: string;
  quantidade_planejada: number;
  quantidade_produzida: number;
};

export type ApontamentoInfo = {
  tipo: TipoApontamento;
  data_hora: string;
};

export type OrdemInfo = {
  numero: string;
  produto: string;
  pedido: string | null;
  prioridade: Prioridade;
  sequencia_programacao: number;
  quantidade_planejada: number;
  quantidade_produzida: number;
  data_emissao: string;
  data_inicio_prevista: string;
  data_fim_prevista: string;
  data_conclusao: string | null;
  status: StatusOrdem;
  observacao: string | null;
  linha: Linha;
  maquina: string | null;
  pedidos: string[];
  itens: ItemOrdemInfo[];
  apontamentos: ApontamentoInfo[];
};

export type Base = {
  hoje: string;
  produtos: ProdutoInfo[];
  recursos: RecursoInfo[];
  materiais: MaterialInfo[];
  pedidos: PedidoInfo[];
  ordens: OrdemInfo[];
};

export type Falta = {
  material: string;
  descricao: string;
  unidade_medida: string;
  saldo_livre: number;
  necessidade: number;
  falta: number;
  prazo_reposicao_dias: number | null;
};

export type ResultadoAcao = { ok: true } | { ok: false; erro: string };
