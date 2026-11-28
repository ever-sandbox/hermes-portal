"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <h1>Não foi possível carregar os dados</h1>
      <p className="muted">
        A fonte de dados falhou. Confira a configuração do portal (variáveis
        <code> HERMES_PORTAL_*</code>) e os logs do servidor.
      </p>
      <button type="button" onClick={reset}>
        Tentar de novo
      </button>
    </>
  );
}
