import Link from "next/link";
import type { ReactNode } from "react";

export interface TabItem {
  id: string;
  label: string;
  href: string;
  icon?: ReactNode;
  count?: number;
}

/**
 * Abas como links (rotas ou `?aba=`): funcionam sem JavaScript, entram no histórico e podem ser
 * compartilhadas. A aba ativa tem `aria-current="page"`.
 */
export function Tabs({
  items,
  active,
  label,
}: {
  items: TabItem[];
  active: string;
  label: string;
}) {
  return (
    <nav className="tabs" aria-label={label}>
      {items.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          className="tab"
          aria-current={tab.id === active ? "page" : undefined}
          scroll={false}
        >
          {tab.icon}
          {tab.label}
          {tab.count !== undefined && <span className="tab-count">{tab.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** Lê `?aba=` com fallback para a primeira aba conhecida. */
export function pickTab<T extends string>(
  value: string | string[] | undefined,
  ids: readonly T[],
): T {
  const raw = Array.isArray(value) ? value[0] : value;
  return ids.find((id) => id === raw) ?? (ids[0] as T);
}
