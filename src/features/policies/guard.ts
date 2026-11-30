import "server-only";
import { notFound } from "next/navigation";
import { canSeePolicies } from "./flag";

/**
 * Páginas de políticas: com a flag desligada, ou para quem não é admin, 404 (a área nem
 * "existe"). Conferido no servidor em cada página, não só no menu. `check` é trocável nos testes.
 */
export async function requireAdmin(check: () => Promise<boolean> = canSeePolicies): Promise<void> {
  if (!(await check())) notFound();
}
