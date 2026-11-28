import { Check, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Tone } from "@/lib/labels";
import { Dot } from "./StatusPill";

export interface FacetOption {
  key: string;
  label: string;
  tone?: Tone;
  count: number;
  active: boolean;
  href: string;
}

/** Grupo de filtros como links (funciona sem JS, fica na URL), com contagem por opção. */
export function Facet({ title, options }: { title: string; options: FacetOption[] }) {
  if (options.length === 0) return null;
  return (
    <div className="facet" role="group" aria-label={title}>
      <h3 className="facet-title">{title}</h3>
      <ul>
        {options.map((option) => (
          <li key={option.key}>
            <Link
              href={option.href}
              className="facet-option"
              data-active={option.active}
              scroll={false}
            >
              <span className="facet-check" aria-hidden>
                {option.active && <Check size={12} strokeWidth={3} />}
              </span>
              {option.tone && <Dot tone={option.tone} />}
              <span className="facet-label truncate">{option.label}</span>
              <span className="facet-count num">{option.count}</span>
              <span className="visually-hidden">{option.active ? "(filtro ativo)" : ""}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Coluna lateral de filtros, como no Argo CD. `clearHref` aparece quando há filtro ativo. */
export function FilterPanel({
  clearHref,
  children,
}: {
  clearHref: string | null;
  children: ReactNode;
}) {
  return (
    <aside className="filters" aria-label="Filtros">
      <div className="row-between">
        <h2 className="filters-title">Filtros</h2>
        {clearHref && (
          <Link href={clearHref} className="btn btn-ghost btn-sm">
            <X size={14} aria-hidden /> Limpar
          </Link>
        )}
      </div>
      {children}
    </aside>
  );
}
