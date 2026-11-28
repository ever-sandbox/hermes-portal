"use client";

import { TriangleAlert } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="state-page" role="alert">
      <span className="empty-icon" aria-hidden>
        <TriangleAlert size={24} />
      </span>
      <h1>Não foi possível carregar os dados</h1>
      <p className="muted">
        A fonte de dados falhou. Confira a configuração do portal (variáveis{" "}
        <code>HERMES_PORTAL_*</code>) e os logs do servidor.
      </p>
      {error.digest && <p className="subtle mono">referência {error.digest}</p>}
      <button type="button" className="btn btn-primary" onClick={reset}>
        Tentar de novo
      </button>
    </div>
  );
}
