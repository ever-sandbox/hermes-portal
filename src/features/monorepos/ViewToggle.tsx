import { LayoutGrid, List } from "lucide-react";
import Link from "next/link";
import { toggleHref, type MonorepoFilters } from "./filters";

/** Alterna entre blocos e lista, mantendo os filtros. */
export function ViewToggle({ filters }: { filters: MonorepoFilters }) {
  const options = [
    { view: "tiles" as const, label: "Blocos", Icon: LayoutGrid },
    { view: "list" as const, label: "Lista", Icon: List },
  ];
  return (
    <div className="segmented" role="group" aria-label="Visualização">
      {options.map(({ view, label, Icon }) => (
        <Link
          key={view}
          href={toggleHref(filters, { view })}
          className="segmented-option"
          aria-current={filters.view === view ? "true" : undefined}
          scroll={false}
        >
          <Icon size={16} aria-hidden />
          <span>{label}</span>
        </Link>
      ))}
    </div>
  );
}
