const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

const UNIDADES: Record<string, string> = {
  UN: "un.",
  CJ: "cj.",
  KG: "kg",
  G: "g",
  M: "m",
  M2: "m²",
  L: "l",
};

export function arredondar(valor: number, casas = 4): number {
  const fator = 10 ** casas;
  return Math.round(valor * fator) / fator;
}

export function formatarQuantidade(valor: number, unidade?: string): string {
  const numero = decimal.format(arredondar(valor, 3));
  return unidade ? `${numero} ${UNIDADES[unidade] ?? unidade}` : numero;
}

export function formatarInteiro(valor: number): string {
  return inteiro.format(valor);
}

export function formatarPercentual(fracao: number): string {
  return `${Math.round(fracao * 100)}%`;
}

export function formatarHoras(milissegundos: number): string {
  const totalMinutos = Math.max(0, Math.floor(milissegundos / 60_000));
  return `${Math.floor(totalMinutos / 60)}h${String(totalMinutos % 60).padStart(2, "0")}`;
}

export function formatarDuracao(milissegundos: number): string {
  const totalSegundos = Math.max(0, Math.floor(milissegundos / 1000));
  const horas = Math.floor(totalSegundos / 3600);
  const minutos = Math.floor((totalSegundos % 3600) / 60);
  const segundos = totalSegundos % 60;
  return [horas, minutos, segundos].map((parte) => String(parte).padStart(2, "0")).join(":");
}
