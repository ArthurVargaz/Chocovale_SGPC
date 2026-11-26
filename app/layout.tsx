import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.min.css";
import "./globals.css";
import { Cabecalho } from "@/components/cabecalho";
import { ProvedorAvisos } from "@/components/avisos";

const fonteTitulo = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--fonte-titulo",
  display: "swap",
});

const fonteTexto = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--fonte-texto",
  display: "swap",
});

const fonteMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--fonte-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "SGPC · ChocoVale", template: "%s · SGPC ChocoVale" },
  description: "Sistema de Gestão da Produção de Chocolates da ChocoVale Indústria de Chocolates Ltda.",
};

export default function LayoutRaiz({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${fonteTitulo.variable} ${fonteTexto.variable} ${fonteMono.variable}`}>
      <body>
        <ProvedorAvisos>
          <Cabecalho />
          <main className="container-xl py-4 py-lg-5">{children}</main>
        </ProvedorAvisos>
      </body>
    </html>
  );
}
