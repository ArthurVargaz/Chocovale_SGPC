"use client";

import { useEffect, useRef, useState } from "react";

export type OpcaoMenu = {
  rotulo: string;
  icone: string;
  perigo?: boolean;
  desabilitada?: boolean;
  aoSelecionar: () => void;
};

export function MenuAcoes({ opcoes, icone = "bi-chevron-down" }: { opcoes: OpcaoMenu[]; icone?: string }) {
  const [aberto, setAberto] = useState(false);
  const referencia = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const aoClicarFora = (evento: MouseEvent) => {
      if (!referencia.current?.contains(evento.target as Node)) setAberto(false);
    };
    document.addEventListener("mousedown", aoClicarFora);
    return () => document.removeEventListener("mousedown", aoClicarFora);
  }, [aberto]);

  return (
    <div className="menu-acoes" ref={referencia}>
      <button
        type="button"
        className="btn-icone"
        aria-label="Ações"
        aria-expanded={aberto}
        onClick={() => setAberto((valor) => !valor)}
      >
        <i className={`bi ${icone}`} />
      </button>
      {aberto && (
        <ul className="dropdown-menu show">
          {opcoes.map((opcao) => (
            <li key={opcao.rotulo}>
              <button
                type="button"
                className={`dropdown-item d-flex align-items-center gap-2${opcao.perigo && !opcao.desabilitada ? " text-danger" : ""}`}
                disabled={opcao.desabilitada}
                onClick={() => {
                  setAberto(false);
                  opcao.aoSelecionar();
                }}
              >
                <i className={`bi ${opcao.icone}`} />
                {opcao.rotulo}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
