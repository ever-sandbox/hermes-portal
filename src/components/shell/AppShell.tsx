import type { ReactNode } from "react";
import { BookOpen } from "lucide-react";
import type { BrandManifest } from "@/lib/brand/brand";
import { docsLink } from "@/lib/rules";
import { Breadcrumbs } from "./Breadcrumbs";
import { MenuButton } from "./MenuButton";
import { SearchBox } from "./SearchBox";
import { Sidebar } from "./Sidebar";
import { ThemeToggle } from "./Toggles";

/** "Ajuda" na barra superior: o guia de leitura do portal, se houver documentação. */
function HelpLink() {
  const href = docsLink("guias/ler-portal/");
  if (!href) return null;
  return (
    <a className="btn btn-ghost topbar-help" href={href} target="_blank" rel="noreferrer">
      <BookOpen size={16} aria-hidden /> Ajuda
    </a>
  );
}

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
              <HelpLink />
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
              Este portal só lê. As únicas ações são pedir uma promoção ou um repositório novo;
              aprovar e fazer merge continuam no GitHub.
            </span>
          </footer>
        </div>
      </div>
    </>
  );
}
