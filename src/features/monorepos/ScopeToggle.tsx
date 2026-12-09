import Link from "next/link";
import { toggleHref, type MonorepoFilters } from "./filters";

/**
 * "Meus repositórios | Todos": a lista abre nos repositórios dos times de quem está vendo.
 * Sem login ou sem time dono de repositório, não há "Meus": só a nota de por quê.
 */
export function ScopeToggle({
  filters,
  hasTeams,
  note,
}: {
  filters: MonorepoFilters;
  hasTeams: boolean;
  note: string;
}) {
  if (!hasTeams) return <p className="subtle scope-note">{note}</p>;
  const options = [
    { all: false, label: "Meus repositórios" },
    { all: true, label: "Todos" },
  ];
  return (
    <div className="row scope-toggle">
      <div className="segmented" role="group" aria-label="Quais repositórios">
        {options.map(({ all, label }) => (
          <Link
            key={label}
            href={toggleHref(filters, { all, team: [] })}
            className="segmented-option"
            aria-current={filters.all === all ? "true" : undefined}
            scroll={false}
          >
            <span>{label}</span>
          </Link>
        ))}
      </div>
      {!filters.all && <span className="subtle">{note}</span>}
    </div>
  );
}
