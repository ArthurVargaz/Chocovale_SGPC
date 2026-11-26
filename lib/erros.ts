export class ErroNegocio extends Error {}

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ErroNegocio) return erro.message;
  console.error(erro);
  return "Não foi possível concluir a operação. Tente novamente.";
}
