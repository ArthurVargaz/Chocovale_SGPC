import type { Linha, Prioridade, StatusOrdem, StatusPedido, StatusRecurso, TipoMaterial } from "@prisma/client";
import { indexar, type Indices } from "@/lib/consultas";
import { diasEntre, formatarDiaMes, primeiroDiaUtil, segundaDaSemana, somarDias } from "@/lib/datas";
import { calcularFaltas, calcularNecessidades, saldoLivre } from "@/lib/dominio/necessidade";
import {
  cargaDaOrdem,
  maquinasOrdenadas,
  programacaoPorMaquina,
  recursosDaOrdem,
  STATUS_ABERTOS,
  STATUS_NO_QUADRO,
  unidadesPorDia,
} from "@/lib/dominio/ordens";
import {
  calcularProgresso,
  calcularTempo,
  situacaoDaMaquina,
  tempoDecorridoMs,
  type ItemEmProducao,
} from "@/lib/dominio/producao";
import type { Base, OrdemInfo, PedidoInfo, RecursoInfo } from "@/lib/tipos";

const LINHAS_ATIVAS: Linha[] = ["regular", "natal"];

type Tom = "sucesso" | "ok" | "perigo" | "producao" | "info" | "neutro";

type Situacao = { rotulo: string; tom: Tom };

export type OrdemEmCurso = {
  numero: string;
  status: StatusOrdem;
  linha: Linha;
  produtos: string[];
  itens: ItemEmProducao[];
  clientes: string[];
  planejado: number;
  produzidoBase: number;
  minutosPrevistos: number;
  acumuladoMs: number;
  emExecucaoDesde: string | null;
  maquina: string | null;
  inicioPrevisto: string;
  indisponiveis: string[];
  capacidadeDiaMs: number;
  usoHojeMs: number;
  esgotadaHoje: boolean;
  limiteEm: string | null;
  calculadoEm: string;
};

type MaquinaDaLinha = {
  codigo: string;
  descricao: string;
  linha: Linha;
  status: StatusRecurso;
};

function maquinasAtivas(base: Base): MaquinaDaLinha[] {
  return maquinasOrdenadas(base.recursos)
    .filter((maquina) => maquina.status !== "inativo")
    .map(({ codigo, descricao, linha, status }) => ({ codigo, descricao, linha, status }));
}

function clientesDaOrdem(ordem: OrdemInfo, base: Base): string[] {
  const clientes = ordem.pedidos
    .map((numero) => base.pedidos.find((pedido) => pedido.numero === numero)?.cliente)
    .filter((cliente): cliente is string => Boolean(cliente));
  return [...new Set(clientes)];
}

function descricoesDaOrdem(ordem: OrdemInfo, indices: Indices): string[] {
  return ordem.itens.map((item) => indices.produtos.get(item.produto)?.descricao ?? item.produto);
}

function progressoDaOrdem(ordem: OrdemInfo, indices: Indices, agora: number): number {
  const carga = cargaDaOrdem(ordem, indices);
  return calcularProgresso(ordem, tempoDecorridoMs(calcularTempo(ordem.apontamentos), agora), carga.minutosGargalo);
}

function minutosNoGargalo(produto: string, gargalo: string | null, ordem: OrdemInfo, indices: Indices): number {
  return (indices.produtos.get(produto)?.roteiro ?? [])
    .filter((etapa) => {
      const ehMaquina = indices.recursos.get(etapa.recurso)?.tipo === "maquina";
      return (ordem.maquina && ehMaquina ? ordem.maquina : etapa.recurso) === gargalo;
    })
    .reduce((soma, etapa) => soma + etapa.tempo_unitario_min, 0);
}

function montarOrdemEmCurso(ordem: OrdemInfo, base: Base, indices: Indices): OrdemEmCurso {
  const carga = cargaDaOrdem(ordem, indices);
  const tempo = calcularTempo(ordem.apontamentos);
  const maquina = ordem.maquina ? indices.recursos.get(ordem.maquina) : undefined;
  const agora = Date.now();
  const situacao = maquina ? situacaoDaMaquina(base.ordens, maquina, agora) : null;
  return {
    numero: ordem.numero,
    status: ordem.status,
    linha: ordem.linha,
    produtos: descricoesDaOrdem(ordem, indices),
    itens: ordem.itens.map((item) => ({
      produto: item.produto,
      descricao: indices.produtos.get(item.produto)?.descricao ?? item.produto,
      planejado: item.quantidade_planejada,
      produzidoBase: item.quantidade_produzida,
      minutosPorUnidade: minutosNoGargalo(item.produto, carga.gargalo, ordem, indices),
    })),
    clientes: clientesDaOrdem(ordem, base),
    planejado: ordem.quantidade_planejada,
    produzidoBase: ordem.quantidade_produzida,
    minutosPrevistos: carga.minutosGargalo,
    acumuladoMs: tempo.acumuladoMs,
    emExecucaoDesde: tempo.emExecucaoDesde,
    maquina: maquina ? `${maquina.codigo} · ${maquina.descricao}` : null,
    inicioPrevisto: ordem.data_inicio_prevista,
    indisponiveis: recursosDaOrdem(ordem, indices)
      .filter((recurso) => recurso.status !== "disponivel")
      .map((recurso) => `${recurso.codigo} · ${recurso.descricao}`),
    capacidadeDiaMs: situacao?.capacidadeMs ?? 0,
    usoHojeMs: situacao?.usoHojeMs ?? 0,
    esgotadaHoje: situacao?.esgotadaHoje ?? false,
    limiteEm:
      situacao?.emExecucao?.numero === ordem.numero && situacao.limite !== null
        ? new Date(situacao.limite).toISOString()
        : null,
    calculadoEm: new Date(agora).toISOString(),
  };
}

function pendentesSemOrdem(base: Base, indices: Indices): PedidoInfo[] {
  return base.pedidos.filter((pedido) => pedido.status === "pendente" && !indices.ordemDoPedido.has(pedido.numero));
}

function situacaoDoPedido(
  pedido: PedidoInfo,
  ordem: OrdemInfo | undefined,
  progresso: number,
  faltaMaterial: boolean,
  semEstrutura: boolean,
): Situacao {
  if (pedido.status === "cancelado") return { rotulo: "Cancelado", tom: "neutro" };
  if (pedido.status === "atendido") {
    return {
      rotulo: ordem?.data_conclusao ? `Atendido · ${formatarDiaMes(ordem.data_conclusao)}` : "Atendido",
      tom: "sucesso",
    };
  }
  if (pedido.status === "em_producao" || ordem?.status === "em_producao") {
    return { rotulo: `Em produção · ${Math.round(progresso * 100)}%`, tom: "producao" };
  }
  if (ordem?.status === "concluida") return { rotulo: "Produzido", tom: "sucesso" };
  if (ordem?.status === "planejada") return { rotulo: "OP gerada · a programar", tom: "info" };
  if (ordem?.status === "liberada") {
    return { rotulo: `Programado · ${formatarDiaMes(ordem.data_inicio_prevista)}`, tom: "info" };
  }
  if (semEstrutura) return { rotulo: "Sem estrutura", tom: "perigo" };
  return faltaMaterial ? { rotulo: "Falta material", tom: "perigo" } : { rotulo: "Atendível", tom: "ok" };
}

export function montarVisaoGeral(base: Base) {
  const indices = indexar(base);
  const agora = Date.now();
  const dataPrazo = `${base.hoje.slice(0, 4)}-12-20`;
  const progressoPorOrdem = new Map(base.ordens.map((ordem) => [ordem.numero, progressoDaOrdem(ordem, indices, agora)]));

  const validos = base.pedidos.filter((pedido) => pedido.status !== "cancelado");
  const demanda = validos.reduce((total, pedido) => total + pedido.quantidade, 0);
  const produzido = validos.reduce((total, pedido) => {
    if (pedido.status === "atendido") return total + pedido.quantidade;
    if (pedido.status !== "em_producao") return total;
    const ordem = indices.ordemDoPedido.get(pedido.numero);
    return total + pedido.quantidade * (ordem ? (progressoPorOrdem.get(ordem.numero) ?? 0) : 0);
  }, 0);

  const pendentes = pendentesSemOrdem(base, indices);
  const porLinha = Object.fromEntries(
    LINHAS_ATIVAS.map((linha) => {
      const daLinha = pendentes.filter((pedido) => indices.produtos.get(pedido.produto)?.linha === linha);
      return [linha, { pedidos: daLinha.length, volume: daLinha.reduce((total, pedido) => total + pedido.quantidade, 0) }];
    }),
  ) as Record<Linha, { pedidos: number; volume: number }>;

  const alertas = calcularFaltas(
    calcularNecessidades(
      pendentes.map((pedido) => ({ produto: pedido.produto, quantidade: pedido.quantidade })),
      indices.produtos,
    ),
    indices.materiais,
  );
  const abaixoMinimo = base.materiais
    .filter((material) => material.estoque && material.estoque.quantidade_disponivel < material.estoque.estoque_minimo)
    .sort(
      (a, b) =>
        a.estoque!.quantidade_disponivel / (a.estoque!.estoque_minimo || 1) -
        b.estoque!.quantidade_disponivel / (b.estoque!.estoque_minimo || 1),
    );
  const criticos = new Set([...alertas.map((falta) => falta.material), ...abaixoMinimo.map((material) => material.codigo)]);
  const pior = alertas[0]
    ? { tipo: "falta" as const, falta: alertas[0] }
    : abaixoMinimo[0]
      ? {
          tipo: "minimo" as const,
          codigo: abaixoMinimo[0].codigo,
          descricao: abaixoMinimo[0].descricao,
          unidade_medida: abaixoMinimo[0].unidade_medida,
          disponivel: abaixoMinimo[0].estoque!.quantidade_disponivel,
          minimo: abaixoMinimo[0].estoque!.estoque_minimo,
          prazo_reposicao_dias: abaixoMinimo[0].prazo_reposicao_dias,
        }
      : null;

  const limiteEntregas = somarDias(base.hoje, 3);
  const entregas = base.pedidos
    .filter(
      (pedido) =>
        (pedido.status === "pendente" || pedido.status === "em_producao") && pedido.data_entrega <= limiteEntregas,
    )
    .map((pedido) => {
      const ordem = indices.ordemDoPedido.get(pedido.numero);
      return {
        numero: pedido.numero,
        cliente: pedido.cliente,
        produto: indices.produtos.get(pedido.produto)?.descricao ?? pedido.produto,
        quantidade: pedido.quantidade,
        data_entrega: pedido.data_entrega,
        atrasado: pedido.data_entrega < base.hoje,
        urgente: pedido.data_entrega <= somarDias(base.hoje, 1),
        situacao: situacaoDoPedido(pedido, ordem, ordem ? (progressoPorOrdem.get(ordem.numero) ?? 0) : 0, false, false),
      };
    });

  return {
    prazo: {
      data: dataPrazo,
      dias: Math.max(0, diasEntre(base.hoje, dataPrazo)),
      encerrado: base.hoje > dataPrazo,
      produzido: Math.round(produzido),
      demanda,
      ordensAbertas: base.ordens.filter((ordem) => STATUS_ABERTOS.includes(ordem.status)).length,
    },
    aguardando: {
      total: pendentes.length,
      volume: pendentes.reduce((total, pedido) => total + pedido.quantidade, 0),
      porLinha,
    },
    criticos: { total: criticos.size, pior },
    emProducao: maquinasAtivas(base).map((maquina) => {
      const ordem = base.ordens.find((item) => item.maquina === maquina.codigo && item.status === "em_producao");
      return { maquina, ordem: ordem ? montarOrdemEmCurso(ordem, base, indices) : null };
    }),
    alertas,
    entregas,
  };
}

export type LinhaPedido = {
  numero: string;
  cliente: string;
  produto: string;
  produtoDescricao: string;
  linha: Linha | null;
  quantidade: number;
  data_pedido: string;
  data_entrega: string;
  prioridade: Prioridade;
  status: StatusPedido;
  ordem: string | null;
  situacao: Situacao;
  selecionavel: boolean;
};

export type ProdutoOpcao = { codigo: string; descricao: string; lote_minimo: number; linha: Linha };

export function montarPedidos(base: Base): { pedidos: LinhaPedido[]; produtos: ProdutoOpcao[] } {
  const indices = indexar(base);
  const agora = Date.now();
  const pedidos = base.pedidos.map((pedido) => {
    const produto = indices.produtos.get(pedido.produto);
    const ordem = indices.ordemDoPedido.get(pedido.numero);
    const semOrdem = pedido.status === "pendente" && !ordem;
    const semEstrutura = semOrdem && (produto?.componentes.length ?? 0) === 0;
    const faltaMaterial =
      semOrdem &&
      !semEstrutura &&
      calcularFaltas(
        calcularNecessidades([{ produto: pedido.produto, quantidade: pedido.quantidade }], indices.produtos),
        indices.materiais,
      ).length > 0;
    return {
      ...pedido,
      produtoDescricao: produto?.descricao ?? pedido.produto,
      linha: produto?.linha ?? null,
      ordem: ordem?.numero ?? null,
      situacao: situacaoDoPedido(
        pedido,
        ordem,
        ordem ? progressoDaOrdem(ordem, indices, agora) : 0,
        faltaMaterial,
        semEstrutura,
      ),
      selecionavel: semOrdem && Boolean(produto?.linha),
    };
  });
  const produtos = base.produtos
    .filter((produto): produto is typeof produto & { linha: Linha } => produto.ativo && produto.linha !== null)
    .map(({ codigo, descricao, lote_minimo, linha }) => ({ codigo, descricao, lote_minimo, linha }));
  return { pedidos, produtos };
}

export type CartaoOrdem = {
  numero: string;
  linha: Linha;
  maquina: string | null;
  status: StatusOrdem;
  prioridade: Prioridade;
  itens: { codigo: string; descricao: string; quantidade_planejada: number; quantidade_produzida: number }[];
  clientes: string[];
  pedidos: string[];
  quantidade: number;
  loteMinimo: number;
  emissao: string;
  inicio: string;
  fim: string;
  conclusao: string | null;
  progresso: number;
  observacao: string | null;
  porDia: Record<string, number>;
};

export type MaquinaNoQuadro = MaquinaDaLinha & { avisos: string[] };

export function montarOrdens(base: Base) {
  const indices = indexar(base);
  const agora = Date.now();
  const { ocupacao, partes } = programacaoPorMaquina(base.ordens, indices);
  const cartoes: CartaoOrdem[] = base.ordens
    .filter((ordem) => ordem.status !== "cancelada")
    .map((ordem) => ({
      numero: ordem.numero,
      linha: ordem.linha,
      maquina: ordem.maquina,
      status: ordem.status,
      prioridade: ordem.prioridade,
      itens: ordem.itens.map((item) => ({
        codigo: item.produto,
        descricao: indices.produtos.get(item.produto)?.descricao ?? item.produto,
        quantidade_planejada: item.quantidade_planejada,
        quantidade_produzida: item.quantidade_produzida,
      })),
      clientes: clientesDaOrdem(ordem, base),
      pedidos: ordem.pedidos,
      quantidade: ordem.quantidade_planejada,
      loteMinimo: Math.max(...ordem.itens.map((item) => indices.produtos.get(item.produto)?.lote_minimo ?? 0), 0),
      emissao: ordem.data_emissao,
      inicio: ordem.data_inicio_prevista,
      fim: ordem.data_fim_prevista,
      conclusao: ordem.data_conclusao,
      progresso: progressoDaOrdem(ordem, indices, agora),
      observacao: ordem.observacao,
      porDia: unidadesPorDia(ordem.quantidade_planejada, partes.get(ordem.numero)),
    }));

  const recursosEmRoteiros = new Set(base.produtos.flatMap((produto) => produto.roteiro.map((etapa) => etapa.recurso)));
  const maquinas: MaquinaNoQuadro[] = maquinasOrdenadas(base.recursos).map(({ codigo, descricao, linha, status }) => ({
      codigo,
      descricao,
      linha,
      status,
      avisos: base.recursos
        .filter(
          (recurso) =>
            recurso.tipo !== "maquina" &&
            recurso.linha === linha &&
            recursosEmRoteiros.has(recurso.codigo) &&
            recurso.status !== "disponivel",
        )
        .map((recurso) => recurso.codigo),
    }));

  return {
    hoje: base.hoje,
    semanaInicial: segundaDaSemana(primeiroDiaUtil(base.hoje)),
    planejadas: cartoes.filter((cartao) => cartao.status === "planejada"),
    programadas: cartoes.filter((cartao) => STATUS_NO_QUADRO.includes(cartao.status)),
    ocupacao,
    maquinas,
  };
}

export type LinhaEstoque = {
  codigo: string;
  descricao: string;
  tipo: TipoMaterial;
  unidade: string;
  fisico: number | null;
  reservado: number | null;
  livre: number | null;
  minimo: number | null;
  prazo: number | null;
  critico: boolean;
};

export function montarEstoque(base: Base): LinhaEstoque[] {
  return base.materiais.map((material) => {
    const estoque = material.estoque;
    return {
      codigo: material.codigo,
      descricao: material.descricao,
      tipo: material.tipo,
      unidade: material.unidade_medida,
      fisico: estoque?.quantidade_disponivel ?? null,
      reservado: estoque?.quantidade_reservada ?? null,
      livre: estoque ? saldoLivre(material) : null,
      minimo: estoque?.estoque_minimo ?? null,
      prazo: material.prazo_reposicao_dias,
      critico: Boolean(estoque && estoque.quantidade_disponivel < estoque.estoque_minimo),
    };
  });
}

export function montarRecursos(base: Base): RecursoInfo[] {
  return [...base.recursos].sort(
    (a, b) => LINHAS_ATIVAS.indexOf(a.linha) - LINHAS_ATIVAS.indexOf(b.linha) || a.codigo.localeCompare(b.codigo),
  );
}

type ItemFila = {
  numero: string;
  linha: Linha;
  maquina: string | null;
  produtos: string[];
  quantidade: number;
  inicio: string;
};

export function montarProducao(base: Base): {
  linhas: { maquina: MaquinaDaLinha; ordem: OrdemEmCurso | null }[];
  fila: ItemFila[];
} {
  const indices = indexar(base);
  const liberadas = base.ordens
    .filter((ordem) => ordem.status === "liberada")
    .sort(
      (a, b) =>
        a.data_inicio_prevista.localeCompare(b.data_inicio_prevista) ||
        a.sequencia_programacao - b.sequencia_programacao,
    );
  const linhas = maquinasAtivas(base).map((maquina) => {
    const ordem =
      base.ordens.find((item) => item.maquina === maquina.codigo && item.status === "em_producao") ??
      liberadas.find((item) => item.maquina === maquina.codigo);
    return { maquina, ordem: ordem ? montarOrdemEmCurso(ordem, base, indices) : null };
  });
  const atuais = new Set(linhas.map((item) => item.ordem?.numero));
  const fila = liberadas
    .filter((ordem) => !atuais.has(ordem.numero))
    .slice(0, 6)
    .map((ordem) => ({
      numero: ordem.numero,
      linha: ordem.linha,
      maquina: ordem.maquina,
      produtos: descricoesDaOrdem(ordem, indices),
      quantidade: ordem.quantidade_planejada,
      inicio: ordem.data_inicio_prevista,
    }));
  return { linhas, fila };
}

