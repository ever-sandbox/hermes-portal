import { parseAdminEntry } from "./parse-delivery";

/** Quem pode entrar: uma org inteira ou um time dela. */
export interface AccessEntry {
  org: string;
  team: string | null;
}

/**
 * `HERMES_PORTAL_ACCESS`: `org` ou `org*time`, separados por vírgula. Vazio = as orgs donas dos
 * repositórios configurados. Entrada inválida é erro: uma lista lida pela metade seria outra lista.
 */
export function parseAccess(raw: string | undefined, repos: readonly string[]): AccessEntry[] {
  const items = (raw ?? "")
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (items.length === 0) {
    const owners = new Map(repos.map((repo) => repo.split("/")[0] ?? "").map(byLower));
    return [...owners.values()].map((org) => ({ org, team: null }));
  }
  return items.map((item) => {
    const entry = parseAdminEntry(item);
    if (!entry) {
      throw new Error(`HERMES_PORTAL_ACCESS inválido (${item}): use <org> ou <org>*<time>.`);
    }
    return entry.kind === "team"
      ? { org: entry.org, team: entry.team }
      : { org: entry.login, team: null };
  });
}

const byLower = (name: string): [string, string] => [name.toLowerCase(), name];
