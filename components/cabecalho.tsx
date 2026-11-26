"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ABAS = [
  { href: "/", rotulo: "Visão Geral", icone: "bi-speedometer2" },
  { href: "/pedidos", rotulo: "Pedidos", icone: "bi-box-seam" },
  { href: "/ordens", rotulo: "Ordens de Produção", icone: "bi-calendar3" },
  { href: "/estoque", rotulo: "Estoque", icone: "bi-archive" },
  { href: "/recursos", rotulo: "Recursos", icone: "bi-sliders" },
  { href: "/producao", rotulo: "Produção", icone: "bi-bar-chart-line" },
];

export function Cabecalho() {
  const caminho = usePathname();

  return (
    <header className="cabecalho">
      <div className="container-xl cabecalho-conteudo">
        <Link href="/" className="marca">
          <Image src="/logo-sgpc.png" alt="SGPC" width={111} height={37} priority />
          <span className="marca-divisor" />
          <span>
            <span className="marca-nome">ChocoVale</span>
            <span className="marca-subtitulo">Gestão da Produção</span>
          </span>
        </Link>
        <nav className="abas" aria-label="Navegação principal">
          {ABAS.map((aba) => {
            const ativa = aba.href === "/" ? caminho === "/" : caminho.startsWith(aba.href);
            return (
              <Link
                key={aba.href}
                href={aba.href}
                className={`aba${ativa ? " ativa" : ""}`}
                aria-current={ativa ? "page" : undefined}
              >
                <i className={`bi ${aba.icone}`} />
                {aba.rotulo}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
