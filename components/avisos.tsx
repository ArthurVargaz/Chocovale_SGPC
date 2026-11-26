"use client";

import { createContext, useCallback, useContext, useState } from "react";

type TipoAviso = "sucesso" | "erro";
type Aviso = { id: number; tipo: TipoAviso; texto: string };

const ContextoAvisos = createContext<(tipo: TipoAviso, texto: string) => void>(() => {});

export function ProvedorAvisos({ children }: { children: React.ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);

  const remover = useCallback((id: number) => {
    setAvisos((atuais) => atuais.filter((aviso) => aviso.id !== id));
  }, []);

  const avisar = useCallback(
    (tipo: TipoAviso, texto: string) => {
      const id = Date.now() + Math.random();
      setAvisos((atuais) => [...atuais, { id, tipo, texto }]);
      setTimeout(() => remover(id), tipo === "erro" ? 7000 : 4500);
    },
    [remover],
  );

  return (
    <ContextoAvisos.Provider value={avisar}>
      {children}
      <div className="avisos" aria-live="polite">
        {avisos.map((aviso) => (
          <div key={aviso.id} className={`aviso ${aviso.tipo}`} role={aviso.tipo === "erro" ? "alert" : "status"}>
            <i
              className={`bi ${aviso.tipo === "erro" ? "bi-exclamation-octagon-fill texto-perigo" : "bi-check-circle-fill texto-sucesso"}`}
            />
            <span className="flex-grow-1">{aviso.texto}</span>
            <button type="button" className="btn-close btn-sm" aria-label="Fechar" onClick={() => remover(aviso.id)} />
          </div>
        ))}
      </div>
    </ContextoAvisos.Provider>
  );
}

export function useAvisos() {
  return useContext(ContextoAvisos);
}
