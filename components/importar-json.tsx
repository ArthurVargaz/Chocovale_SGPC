"use client";

import { useCallback, useState, useTransition } from "react";
import { Modal } from "@/components/modal";
import { useAvisos } from "@/components/avisos";
import { importarArquivo, type ResultadoImportacao } from "@/lib/acoes/importacao";
import type { TipoImportacao } from "@/lib/importacao/comum";

type PropriedadesImportar = {
  tipo: TipoImportacao;
  rotulo: string;
  arquivo: string;
};

export function ImportarJson({ tipo, rotulo, arquivo }: PropriedadesImportar) {
  const avisar = useAvisos();
  const [aberto, setAberto] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [nome, setNome] = useState<string | null>(null);
  const [conteudo, setConteudo] = useState("");
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null);
  const [pendente, iniciar] = useTransition();

  const fechar = useCallback(() => {
    setAberto(false);
    setNome(null);
    setConteudo("");
    setResultado(null);
  }, []);

  async function analisar(arquivoEscolhido: File) {
    if (!/\.(json|txt)$/i.test(arquivoEscolhido.name)) {
      setNome(arquivoEscolhido.name);
      setResultado({ ok: false, erros: ["Envie um arquivo .json ou .txt."] });
      return;
    }
    const texto = await arquivoEscolhido.text();
    setNome(arquivoEscolhido.name);
    setConteudo(texto);
    setResultado(null);
    iniciar(async () => setResultado(await importarArquivo(tipo, texto, false)));
  }

  function confirmar() {
    iniciar(async () => {
      const final = await importarArquivo(tipo, conteudo, true);
      if (final.ok) {
        avisar("sucesso", `${final.criar + final.atualizar} registro(s) de ${arquivo} importado(s).`);
        fechar();
      } else {
        setResultado(final);
      }
    });
  }

  const podeConfirmar = resultado?.ok === true && !pendente;

  return (
    <>
      <button type="button" className="btn btn-choco" onClick={() => setAberto(true)}>
        <i className="bi bi-upload me-2" />
        {rotulo}
      </button>
      <Modal
        aberto={aberto}
        titulo={rotulo}
        subtitulo={`Envie o arquivo ${arquivo} no layout da disciplina.`}
        tamanho="lg"
        aoFechar={fechar}
        rodape={
          <>
            <button type="button" className="btn btn-contorno" onClick={fechar}>
              Cancelar
            </button>
            <button type="button" className="btn btn-choco" disabled={!podeConfirmar} onClick={confirmar}>
              {pendente && resultado?.ok ? (
                <span className="spinner-border spinner-border-sm me-2" />
              ) : (
                <i className="bi bi-check2 me-2" />
              )}
              Confirmar importação
            </button>
          </>
        }
      >
        <label
          className={`zona-arquivo${arrastando ? " ativa" : ""}`}
          onDragOver={(evento) => {
            evento.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(evento) => {
            evento.preventDefault();
            setArrastando(false);
            const escolhido = evento.dataTransfer.files[0];
            if (escolhido) analisar(escolhido);
          }}
        >
          <input
            type="file"
            accept=".json,.txt,application/json,text/plain"
            hidden
            onChange={(evento) => {
              const escolhido = evento.target.files?.[0];
              if (escolhido) analisar(escolhido);
              evento.target.value = "";
            }}
          />
          <i className="bi bi-filetype-json" />
          <div className="fw-semibold mt-2 texto-choco">
            {nome ?? (
              <>
                Arraste o arquivo <span className="mono">{arquivo}</span> aqui ou clique para escolher
              </>
            )}
          </div>
          <div className="texto-suave texto-pequeno mt-1">Aceita .json ou .txt com conteúdo em JSON.</div>
        </label>

        {pendente && !resultado && (
          <div className="d-flex align-items-center gap-2 mt-3 texto-suave">
            <span className="spinner-border spinner-border-sm" />
            Validando o arquivo...
          </div>
        )}

        {resultado?.ok && (
          <div className="alert alert-success d-flex gap-2 mt-3 mb-0">
            <i className="bi bi-check-circle-fill" />
            <div>
              <strong>Arquivo válido.</strong> {resultado.criar} registro(s) novo(s) e {resultado.atualizar} a atualizar.
              Confirme para gravar.
            </div>
          </div>
        )}

        {resultado?.ok && resultado.avisos.length > 0 && (
          <div className="alert alert-warning mt-3 mb-0">
            <div className="fw-semibold mb-2">
              <i className="bi bi-info-circle-fill me-2" />
              {resultado.avisos.length} aviso(s)
            </div>
            <ul className="lista-erros">
              {resultado.avisos.map((aviso, indice) => (
                <li key={indice}>{aviso}</li>
              ))}
            </ul>
          </div>
        )}

        {resultado && !resultado.ok && (
          <div className="alert alert-danger mt-3 mb-0">
            <div className="fw-semibold mb-2">
              <i className="bi bi-exclamation-triangle-fill me-2" />
              {resultado.erros.length} problema(s) encontrado(s). Nada foi gravado.
            </div>
            <ul className="lista-erros">
              {resultado.erros.map((erro, indice) => (
                <li key={indice}>{erro}</li>
              ))}
            </ul>
          </div>
        )}
      </Modal>
    </>
  );
}
