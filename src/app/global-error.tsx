"use client";

/** Falha antes da moldura (por exemplo, o GitHub fora do ar ao conferir o acesso): sem dados. */
export default function GlobalError() {
  return (
    <html lang="pt-BR">
      <body>
        <main>
          <h1>O portal não conseguiu abrir a página</h1>
          <p>Pode ser uma falha passageira do GitHub. Espere um instante e recarregue.</p>
          <p>Se continuar, confira os logs do servidor.</p>
        </main>
      </body>
    </html>
  );
}
