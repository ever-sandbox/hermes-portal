"use client";

import { Search } from "lucide-react";
import { useEffect, useRef } from "react";

/** Busca de monorepos (GET em `/?q=`); "/" foca o campo, como no Argo CD. */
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
        Buscar monorepos
      </label>
      <input
        ref={input}
        id="busca"
        name="q"
        type="search"
        placeholder="Buscar monorepos…"
        autoComplete="off"
      />
      <kbd aria-hidden>/</kbd>
    </form>
  );
}
