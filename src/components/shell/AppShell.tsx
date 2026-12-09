import type { ReactNode } from "react";
import type { BrandManifest } from "@/lib/brand/brand";
import { Breadcrumbs } from "./Breadcrumbs";
import { MenuButton } from "./MenuButton";
import { SearchBox } from "./SearchBox";
import { Sidebar } from "./Sidebar";
import { ThemeToggle } from "./Toggles";

/** Moldura de todas as páginas: barra lateral, barra superior (migalhas e busca) e rodapé. */
export function AppShell({
  brand,
  banner,
  account,
  isAdmin = false,
  children,
}: {
  brand: BrandManifest;
  /** Faixa de aviso global (ex.: modo desenvolvimento), entre a barra superior e o conteúdo. */
  banner?: ReactNode;
  /** Quem está no portal (login com GitHub), no canto da barra superior. */
  account?: ReactNode;
  /** Mostra "Políticas" na barra lateral (decidido no servidor). */
  isAdmin?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <div className="app">
        <Sidebar brand={brand} isAdmin={isAdmin} />
        <div className="app-main">
          <header className="topbar">
            <MenuButton />
            <Breadcrumbs />
            <div className="topbar-actions">
              <SearchBox />
              <ThemeToggle />
              {account}
            </div>
          </header>
          {banner}
          <main id="conteudo" className="content" tabIndex={-1}>
            {children}
          </main>
          <footer className="app-footer">
            <span>
              {brand.name} · {brand.tagline}
            </span>
            <span>
              só lê, exceto dois pedidos ao Hermes (promover e criar repositório): nada aqui aprova
              nem faz merge
            </span>
          </footer>
        </div>
      </div>
    </>
  );
}
