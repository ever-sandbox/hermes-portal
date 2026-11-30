"use client";

import {
  BadgeCheck,
  Boxes,
  Crosshair,
  GitPullRequest,
  LayoutDashboard,
  Layers,
  Rocket,
  Tag,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  activeSection,
  currentMonorepo,
  HOME_ITEM,
  monorepoNav,
  type NavItem,
  type Section,
} from "./nav";

const ICONS: Record<Section, LucideIcon> = {
  monorepos: Boxes,
  visao: LayoutDashboard,
  targets: Crosshair,
  ambientes: Layers,
  candidatas: BadgeCheck,
  prs: GitPullRequest,
  execucoes: Rocket,
  releases: Tag,
};

function NavLink({ item, current }: { item: NavItem; current: boolean }) {
  const Icon = ICONS[item.id];
  return (
    <li>
      <Link
        href={item.href}
        className="nav-link"
        title={item.label}
        aria-current={current ? "page" : undefined}
      >
        <Icon size={18} aria-hidden />
        <span className="nav-label">{item.label}</span>
      </Link>
    </li>
  );
}

/**
 * Barra lateral: "Monorepos" (a lista) e, dentro de um monorepo, as seções dele. Não há seções
 * globais: candidatas, execuções e releases são características de cada monorepo.
 */
export function SidebarNav() {
  const pathname = usePathname() ?? "/";
  const active = activeSection(pathname);
  const monorepo = currentMonorepo(pathname);
  return (
    <nav className="sidebar-nav" aria-label="Seções do portal">
      <p className="nav-heading">Navegação</p>
      <ul>
        <NavLink item={HOME_ITEM} current={active === "monorepos"} />
      </ul>
      {monorepo && (
        <>
          <p className="nav-heading nav-heading-repo truncate" id="nav-monorepo" title={monorepo}>
            {monorepo}
          </p>
          <ul className="nav-group" aria-labelledby="nav-monorepo">
            {monorepoNav(monorepo).map((item) => (
              <NavLink key={item.id} item={item} current={item.id === active} />
            ))}
          </ul>
        </>
      )}
    </nav>
  );
}
