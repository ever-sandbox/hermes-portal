"use client";

import {
  BadgeCheck,
  Boxes,
  Crosshair,
  LayoutDashboard,
  Rocket,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeSection, SECTIONS, type Section } from "./nav";

const ICONS: Record<Section, LucideIcon> = {
  visao: LayoutDashboard,
  times: Users,
  monorepos: Boxes,
  targets: Crosshair,
  candidatas: BadgeCheck,
  execucoes: Rocket,
  releases: Tag,
};

export function SidebarNav() {
  const active = activeSection(usePathname() ?? "/");
  return (
    <nav className="sidebar-nav" aria-label="Seções do portal">
      <p className="nav-heading">Navegação</p>
      <ul>
        {SECTIONS.map((section) => {
          const Icon = ICONS[section.id];
          return (
            <li key={section.id}>
              <Link
                href={section.href}
                className="nav-link"
                title={section.label}
                aria-current={section.id === active ? "page" : undefined}
              >
                <Icon size={18} aria-hidden />
                <span className="nav-label">{section.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
