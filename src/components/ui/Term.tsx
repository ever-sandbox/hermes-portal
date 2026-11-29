import type { ReactNode } from "react";

/**
 * Termo com explicação curta no hover/foco (digest, rc, candidata). A explicação também vai
 * para leitores de tela como texto escondido, porque a bolha fica fora da árvore acessível.
 */
export function Term({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="tooltip term" tabIndex={0}>
      {children}
      <span className="visually-hidden"> ({label})</span>
      <span className="tooltip-bubble tooltip-wide" aria-hidden>
        {label}
      </span>
    </span>
  );
}
