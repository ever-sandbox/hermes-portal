import "server-only";
import { isAdmin } from "@/features/account/admin";

/**
 * A área de Políticas só existe com a flag ligada: `HERMES_PORTAL_POLICIES_ENABLED=true`.
 * Desligada (padrão), ninguém vê o item no menu e as páginas dão 404, nem os admins.
 */
export function policiesEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.HERMES_PORTAL_POLICIES_ENABLED === "true";
}

/** Flag ligada e quem está no portal é admin do Hermes. */
export async function canSeePolicies(
  enabled: () => boolean = policiesEnabled,
  admin: () => Promise<boolean> = isAdmin,
): Promise<boolean> {
  return enabled() && (await admin());
}
