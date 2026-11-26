const FUSO = "America/Sao_Paulo";
const DESLOCAMENTO_FUSO = "-03:00";
const NOMES_DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const NOMES_MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function diaDoInstante(instante: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(instante));
}

export function hojeISO(): string {
  return diaDoInstante(Date.now());
}

export function inicioDoDiaMs(iso: string): number {
  return new Date(`${iso}T00:00:00${DESLOCAMENTO_FUSO}`).getTime();
}

export function paraData(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export function paraISO(data: Date): string {
  return data.toISOString().slice(0, 10);
}

export function isoValido(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = paraData(valor);
  return !Number.isNaN(data.getTime()) && paraISO(data) === valor;
}

export function somarDias(iso: string, dias: number): string {
  const data = paraData(iso);
  data.setUTCDate(data.getUTCDate() + dias);
  return paraISO(data);
}

export function diasEntre(inicio: string, fim: string): number {
  return Math.round((paraData(fim).getTime() - paraData(inicio).getTime()) / 86_400_000);
}

export function ehDiaUtil(iso: string): boolean {
  const dia = paraData(iso).getUTCDay();
  return dia !== 0 && dia !== 6;
}

export function primeiroDiaUtil(iso: string): string {
  let dia = iso;
  while (!ehDiaUtil(dia)) dia = somarDias(dia, 1);
  return dia;
}

export function proximoDiaUtil(iso: string): string {
  return primeiroDiaUtil(somarDias(iso, 1));
}

export function segundaDaSemana(iso: string): string {
  const dia = paraData(iso).getUTCDay();
  return somarDias(iso, dia === 0 ? -6 : 1 - dia);
}

export function diasUteisDaSemana(segunda: string): string[] {
  return [0, 1, 2, 3, 4].map((deslocamento) => somarDias(segunda, deslocamento));
}

export function nomeDia(iso: string): string {
  return NOMES_DIAS[paraData(iso).getUTCDay()];
}

export function formatarData(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function formatarDiaMes(iso: string): string {
  const [, mes, dia] = iso.split("-");
  return `${dia}/${mes}`;
}

export function formatarIntervaloSemana(segunda: string): string {
  const sexta = somarDias(segunda, 4);
  const [anoInicio, mesInicio, diaInicio] = segunda.split("-");
  const [anoFim, mesFim, diaFim] = sexta.split("-");
  const inicio = mesInicio === mesFim ? diaInicio : `${diaInicio} ${NOMES_MESES[Number(mesInicio) - 1]}`;
  const ano = anoInicio === anoFim ? "" : ` ${anoInicio}`;
  return `${inicio}${ano} — ${diaFim} ${NOMES_MESES[Number(mesFim) - 1]} ${anoFim}`;
}
