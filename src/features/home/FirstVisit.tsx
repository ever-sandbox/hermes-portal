"use client";

import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

const KEY = "hermes.primeira-visita.dispensada";

/** Faixa "Primeira vez aqui?": some para sempre (neste navegador) depois de dispensada. */
export function FirstVisit({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(KEY) === "1");
    } catch {
      // Sem localStorage (modo privado restrito): a faixa só fica visível.
    }
  }, []);
  if (hidden) return null;
  const dismiss = () => {
    setHidden(true);
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      // idem
    }
  };
  return (
    <section className="first-visit panel" aria-labelledby="first-visit-title">
      <div className="row-between">
        <h2 id="first-visit-title">Primeira vez aqui?</h2>
        <button type="button" className="btn btn-ghost" onClick={dismiss}>
          <X size={16} aria-hidden /> Dispensar
        </button>
      </div>
      {children}
    </section>
  );
}
