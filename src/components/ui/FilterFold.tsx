"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Abaixo desta largura os filtros começam fechados (no celular a lista vem primeiro). */
const NARROW = "(max-width: 640px)";

/** Filtros recolhíveis: "Filtros (N)"; abertos no computador, fechados no celular. */
export function FilterFold({ active, children }: { active: number; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (window.matchMedia(NARROW).matches) setOpen(false);
  }, []);
  return (
    <details
      className="filters-fold"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="filters-summary">
        <h2 className="filters-title">
          Filtros{active > 0 && <span className="num"> ({active})</span>}
        </h2>
      </summary>
      {children}
    </details>
  );
}
