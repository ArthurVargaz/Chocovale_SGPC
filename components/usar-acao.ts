"use client";

import { useTransition } from "react";
import { useAvisos } from "@/components/avisos";
import type { ResultadoAcao } from "@/lib/tipos";

export function useAcao() {
  const avisar = useAvisos();
  const [pendente, iniciar] = useTransition();

  function executar(acao: () => Promise<ResultadoAcao>, mensagemSucesso?: string, aoConcluir?: () => void) {
    iniciar(async () => {
      const resultado = await acao();
      if (!resultado.ok) {
        avisar("erro", resultado.erro);
        return;
      }
      if (mensagemSucesso) avisar("sucesso", mensagemSucesso);
      aoConcluir?.();
    });
  }

  return { pendente, executar };
}
