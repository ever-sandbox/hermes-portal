import "server-only";
import { notFound } from "next/navigation";
import { isAdmin } from "@/features/account/admin";

/**
 * Páginas de políticas: quem não é admin recebe 404 (a área nem "existe" para os outros).
 * Conferido no servidor em cada página, não só no menu. `check` é trocável nos testes.
 */
export async function requireAdmin(check: () => Promise<boolean> = isAdmin): Promise<void> {
  if (!(await check())) notFound();
}
