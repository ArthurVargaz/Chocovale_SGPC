"use client";

import { useEffect } from "react";

type PropriedadesModal = {
  aberto: boolean;
  titulo: string;
  subtitulo?: string;
  tamanho?: "lg";
  aoFechar: () => void;
  rodape?: React.ReactNode;
  children: React.ReactNode;
};

export function Modal({ aberto, titulo, subtitulo, tamanho, aoFechar, rodape, children }: PropriedadesModal) {
  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") aoFechar();
    };
    document.addEventListener("keydown", aoTeclar);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = "";
    };
  }, [aberto, aoFechar]);

  if (!aberto) return null;

  return (
    <>
      <div className="modal-backdrop show" />
      <div
        className="modal d-block"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onMouseDown={(evento) => {
          if (evento.target === evento.currentTarget) aoFechar();
        }}
      >
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable${tamanho ? ` modal-${tamanho}` : ""}`}>
          <div className="modal-content">
            <div className="modal-header">
              <div>
                <h2 className="modal-title fs-5">{titulo}</h2>
                {subtitulo && <p className="cartao-subtitulo mt-1">{subtitulo}</p>}
              </div>
              <button type="button" className="btn-close" aria-label="Fechar" onClick={aoFechar} />
            </div>
            <div className="modal-body">{children}</div>
            {rodape && <div className="modal-footer">{rodape}</div>}
          </div>
        </div>
      </div>
    </>
  );
}
