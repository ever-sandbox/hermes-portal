"use client";

import { CircleX } from "lucide-react";
import { useEffect, useRef } from "react";
import { plural } from "@/lib/format";

/**
 * Resumo dos erros no topo do passo, com um link para cada campo. Recebe o foco ao aparecer
 * (leitor de tela anuncia; Tab leva aos links). Sem JavaScript, `role="alert"` anuncia igual.
 */
export function ErrorSummary({ errors }: { errors: Array<{ field: string; message: string }> }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  if (errors.length === 0) return null;
  return (
    <div
      ref={ref}
      className="error-summary"
      role="alert"
      tabIndex={-1}
      aria-labelledby="erros-titulo"
    >
      <p id="erros-titulo" className="error-summary-title">
        <CircleX size={16} aria-hidden />
        {`Corrija ${plural(errors.length, "campo", "campos")} para continuar`}
      </p>
      <ul>
        {errors.map((error) => (
          <li key={error.field}>
            <a href={`#campo-${error.field}`}>{error.message}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
