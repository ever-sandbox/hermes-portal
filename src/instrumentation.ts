/** Roda uma vez na subida do servidor, antes do primeiro pedido. */
export async function register(): Promise<void> {
  // O `if` em volta do import (e não um `return` antes) deixa o webpack tirar a conferência,
  // que usa `node:crypto`, do pacote do runtime edge: senão o `next dev` falha em toda página.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertStartup } = await import("@/lib/data/startup");
    assertStartup();
  }
}
