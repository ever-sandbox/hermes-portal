import type { ReactNode } from "react";

/**
 * Dica visual no hover/foco. É complemento: o gatilho precisa ter o próprio nome acessível
 * (texto ou aria-label), por isso a bolha fica fora da árvore de acessibilidade.
 */
export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="tooltip">
      {children}
      <span className="tooltip-bubble" aria-hidden>
        {label}
      </span>
    </span>
  );
}
