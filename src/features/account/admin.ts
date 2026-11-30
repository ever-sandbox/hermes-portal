import "server-only";
import { cache } from "react";
import { authConfig, currentSession } from "@/lib/data/auth";
import { getReportSource } from "@/lib/data";
import type { ReportSource } from "@/lib/data/types";

/** Só desenvolvimento: com `HERMES_PORTAL_SOURCE=fixtures`, todo mundo vira admin. */
export const DEV_ADMIN_ENV = "HERMES_PORTAL_DEV_ADMIN";

export interface AdminInputs {
  source: Pick<ReportSource, "kind" | "getGovernance" | "isTeamMember">;
  /** Login com GitHub configurado (as três variáveis de OAuth). */
  oauth: boolean;
  /** Quem entrou; só é chamado com OAuth. */
  login: () => Promise<string | null>;
  /** Valor de `HERMES_PORTAL_DEV_ADMIN`. */
  devAdmin: string | undefined;
  warn?: (message: string) => void;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Admin = OAuth configurado, alguém logado e o login listado em `administradores` (direto ou
 * como membro ativo de um time `org*time`). Sem OAuth ninguém é admin; qualquer erro vira
 * "não é admin" (com aviso no log), nunca uma exceção. A única exceção é o escape de
 * desenvolvimento, que só vale com a fonte `fixtures`.
 */
export async function decideAdmin(inputs: AdminInputs): Promise<boolean> {
  const { source, warn = (message) => console.warn(message) } = inputs;
  if (source.kind === "fixtures" && inputs.devAdmin?.trim() === "true") return true;
  if (!inputs.oauth) return false;
  try {
    const login = await inputs.login();
    return login ? await listed(source, login, warn) : false;
  } catch (error) {
    warn(`hermes-portal: não deu para decidir se é admin: ${(error as Error).message}`);
    return false;
  }
}

/** O login está em `administradores`, direto ou por um time? Time que falha conta como "não". */
async function listed(
  source: AdminInputs["source"],
  login: string,
  warn: (message: string) => void,
): Promise<boolean> {
  const { admins } = await source.getGovernance();
  if (admins.some((entry) => entry.kind === "user" && same(entry.login, login))) return true;
  for (const entry of admins) {
    if (entry.kind !== "team") continue;
    const member = await source.isTeamMember(entry.org, entry.team, login).catch((error) => {
      const name = `${entry.org}*${entry.team}`;
      warn(
        `hermes-portal: não deu para conferir ${login} no time ${name}: ${(error as Error).message}`,
      );
      return false;
    });
    if (member) return true;
  }
  return false;
}

/** Quem está no portal é admin? Uma decisão por requisição (menu e páginas usam a mesma). */
export const isAdmin = cache(async (): Promise<boolean> => {
  let source: ReportSource;
  try {
    source = getReportSource();
  } catch (error) {
    console.warn(`hermes-portal: fonte de dados indisponível: ${(error as Error).message}`);
    return false;
  }
  return decideAdmin({
    source,
    oauth: authConfig().oauth !== null,
    login: async () => (await currentSession())?.login ?? null,
    devAdmin: process.env[DEV_ADMIN_ENV],
  });
});
