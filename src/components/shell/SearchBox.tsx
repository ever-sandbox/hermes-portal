"use client";

import { Search } from "lucide-react";
import { useEffect, useRef } from "react";

/**
 * Busca de repositórios pelo nome (GET em `/monorepos?q=`); "/" foca o campo, como no Argo CD.
 * O texto diz só o que a busca faz: PR, target e commit não entram (UX-P2-09).
 */
export function SearchBox() {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable]");
      if (event.key === "/" && !typing) {
        event.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <form role="search" action="/monorepos" className="search">
      <Search size={16} aria-hidden />
      <label htmlFor="busca" className="visually-hidden">
        Buscar repositório pelo nome
      </label>
      <input
        ref={input}
        id="busca"
        name="q"
        type="search"
        placeholder="Buscar repositório…"
        autoComplete="off"
      />
      <kbd aria-hidden>/</kbd>
    </form>
  );
}
