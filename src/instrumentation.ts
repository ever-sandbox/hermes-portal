/** Roda uma vez na subida do servidor, antes do primeiro pedido. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { assertStartup } = await import("@/lib/data/startup");
  assertStartup();
}
