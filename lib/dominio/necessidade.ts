import { arredondar } from "@/lib/formato";
import type { Falta, MaterialInfo, ProdutoInfo } from "@/lib/tipos";

export type ItemProducao = { produto: string; quantidade: number };

export function produtosSemEstrutura(itens: ItemProducao[], produtos: Map<string, ProdutoInfo>): string[] {
  return [...new Set(itens.map((item) => item.produto))].filter(
    (codigo) => (produtos.get(codigo)?.componentes.length ?? 0) === 0,
  );
}

export function calcularNecessidades(
  itens: ItemProducao[],
  produtos: Map<string, ProdutoInfo>,
): Map<string, number> {
  const necessidades = new Map<string, number>();
  for (const item of itens) {
    for (const componente of produtos.get(item.produto)?.componentes ?? []) {
      const perda = componente.perda_percentual ?? 0;
      const quantidade = item.quantidade * componente.quantidade * (1 + perda / 100);
      necessidades.set(componente.material, (necessidades.get(componente.material) ?? 0) + quantidade);
    }
  }
  for (const [material, quantidade] of necessidades) necessidades.set(material, arredondar(quantidade));
  return necessidades;
}

export function saldoLivre(material: MaterialInfo | undefined): number {
  if (!material?.estoque) return 0;
  return arredondar(material.estoque.quantidade_disponivel - material.estoque.quantidade_reservada);
}

export function calcularFaltas(
  necessidades: Map<string, number>,
  materiais: Map<string, MaterialInfo>,
): Falta[] {
  const faltas: Falta[] = [];
  for (const [codigo, necessidade] of necessidades) {
    const material = materiais.get(codigo);
    const livre = saldoLivre(material);
    const falta = arredondar(Math.max(0, necessidade - livre));
    if (falta > 0) {
      faltas.push({
        material: codigo,
        descricao: material?.descricao ?? codigo,
        unidade_medida: material?.unidade_medida ?? "",
        saldo_livre: livre,
        necessidade,
        falta,
        prazo_reposicao_dias: material?.prazo_reposicao_dias ?? null,
      });
    }
  }
  return faltas.sort((a, b) => b.falta / b.necessidade - a.falta / a.necessidade);
}
