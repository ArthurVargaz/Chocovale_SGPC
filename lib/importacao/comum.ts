import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { isoValido } from "@/lib/datas";

z.config(z.locales.pt());

export type TipoImportacao =
  | "recursos"
  | "materiais"
  | "produtos"
  | "estrutura_produtos"
  | "estoque"
  | "pedidos"
  | "ordens_producao";

export type Validacao<T> = {
  erros: string[];
  avisos?: string[];
  registros: T[];
  criar: number;
  atualizar: number;
};

export type Gravador<T> = (tx: Prisma.TransactionClient, registros: T[]) => Promise<void>;

type RegistroValido<T> = { rotulo: string; valor: T };

export const campoData = z.string().refine(isoValido, "Data inválida: use o formato AAAA-MM-DD.");

export function validarEstrutura<T>(
  dados: unknown[],
  esquema: z.ZodType<T>,
  campoChave: string,
): { erros: string[]; validos: RegistroValido<T>[] } {
  const erros: string[] = [];
  const validos: RegistroValido<T>[] = [];
  dados.forEach((bruto, indice) => {
    const chave = bruto && typeof bruto === "object" ? (bruto as Record<string, unknown>)[campoChave] : undefined;
    const rotulo = typeof chave === "string" && chave ? `Registro ${indice + 1} (${chave})` : `Registro ${indice + 1}`;
    const resultado = esquema.safeParse(bruto);
    if (resultado.success) {
      validos.push({ rotulo, valor: resultado.data });
      return;
    }
    for (const problema of resultado.error.issues) {
      const campo = problema.path.length > 0 ? `campo "${problema.path.join(".")}": ` : "";
      erros.push(`${rotulo}: ${campo}${problema.message}`);
    }
  });
  return { erros, validos };
}

export function verificarDuplicados<T>(
  validos: RegistroValido<T>[],
  chave: (valor: T) => string,
  campo: string,
  erros: string[],
): void {
  const vistos = new Set<string>();
  for (const registro of validos) {
    const valor = chave(registro.valor);
    if (vistos.has(valor)) erros.push(`${registro.rotulo}: ${campo} "${valor}" repetido no arquivo.`);
    vistos.add(valor);
  }
}
