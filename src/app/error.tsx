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
        Não conseguimos ler os dados do GitHub agora. Tente de novo em alguns segundos; se
        continuar, avise o time da plataforma com a referência abaixo.
      </p>
      {process.env.NODE_ENV === "development" && (
        <p className="subtle">
          Desenvolvimento: confira as variáveis <code>HERMES_PORTAL_*</code> e o log do servidor.
        </p>
      )}
      {error.digest && <p className="subtle mono">referência {error.digest}</p>}
      <button type="button" className="btn btn-primary" onClick={reset}>
        Tentar de novo
      </button>
    </div>
  );
}
