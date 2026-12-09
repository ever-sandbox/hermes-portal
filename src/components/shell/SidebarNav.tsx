"use client";

import {
  BadgeCheck,
  Boxes,
  Crosshair,
  Gauge,
  House,
  GitPullRequest,
  LayoutDashboard,
  Layers,
  SquarePlus,
  Rocket,
  ShieldCheck,
  Tag,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  activeSection,
  currentMonorepo,
  globalNav,
  monorepoNav,
  type NavItem,
  type Section,
} from "./nav";

const ICONS: Record<Section, LucideIcon> = {
  inicio: House,
  monorepos: Boxes,
  metricas: Gauge,
  novo: SquarePlus,
  politicas: ShieldCheck,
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
 * Barra lateral: "Monorepos" (a lista), "Políticas" (só admins) e, dentro de um monorepo, as
 * seções dele. Candidatas, execuções e releases são características de cada monorepo.
 * `isAdmin` vem do servidor (layout); as páginas de políticas conferem de novo.
 */
export function SidebarNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname() ?? "/";
  const active = activeSection(pathname);
  const monorepo = currentMonorepo(pathname);
  return (
    <nav className="sidebar-nav" aria-label="Seções do portal">
      <p className="nav-heading">Navegação</p>
      <ul>
        {globalNav(isAdmin).map((item) => (
          <NavLink key={item.id} item={item} current={item.id === active} />
        ))}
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
