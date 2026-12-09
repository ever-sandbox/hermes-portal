import { Check, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Tone } from "@/lib/labels";
import { FilterFold } from "./FilterFold";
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

/**
 * Coluna lateral de filtros, como no Argo CD, recolhível ("Filtros (N)", fechada no celular).
 * `clearHref` aparece quando há filtro ativo; `active` conta as opções marcadas.
 */
export function FilterPanel({
  clearHref,
  active = 0,
  children,
}: {
  clearHref: string | null;
  active?: number;
  children: ReactNode;
}) {
  return (
    <aside className="filters" aria-label="Filtros">
      <FilterFold active={active}>
        <div className="filters-body">{children}</div>
      </FilterFold>
      {clearHref && (
        <Link href={clearHref} className="btn btn-ghost btn-sm filters-clear">
          <X size={14} aria-hidden /> Limpar
        </Link>
      )}
    </aside>
  );
}
