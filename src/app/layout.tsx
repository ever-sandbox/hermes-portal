import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Hermes · portal", template: "%s · Hermes" },
  description: "Portal somente leitura do Hermes: relatórios de CI e fluxo de ambientes.",
};

// As páginas leem a fonte de dados a cada requisição (fixtures ou GitHub).
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="topbar">
          <Link href="/">Hermes</Link>
          <small>portal somente leitura</small>
        </div>
        <main>{children}</main>
      </body>
    </html>
  );
}
