import "server-only";
import { unstable_rethrow } from "next/navigation";
import { authConfig, currentSession } from "@/lib/data/auth";
import type { ReportSource, Team } from "@/lib/data/types";
import { errorFields, log } from "@/lib/log";

/** Quem está vendo e os times dele que são donos de algum repositório. */
export interface MyTeams {
  /** `null` = sem login com GitHub: o portal não sabe quem é. */
  login: string | null;
  teams: Team[];
}

/** Org do time: a dona dos repositórios que ele declara (`acme/loja` → `acme`). */
function orgOf(team: Team): string | null {
  return team.monorepos[0]?.split("/")[0] ?? null;
}

async function member(source: ReportSource, team: Team, login: string): Promise<boolean> {
  const org = orgOf(team);
  if (!org) return false;
  try {
    return await source.isTeamMember(org, team.slug, login);
  } catch (error) {
    unstable_rethrow(error);
    log("warn", "home.team_unknown", { team: team.slug, ...errorFields(error) });
    return false;
  }
}

/** Times de quem entrou com GitHub; sem login, nenhum (a página mostra todos os repositórios). */
export async function myTeams(source: ReportSource, teams: Team[]): Promise<MyTeams> {
  if (!authConfig().oauth) return { login: null, teams: [] };
  const session = await currentSession();
  if (!session) return { login: null, teams: [] };
  const checks = await Promise.all(teams.map((t) => member(source, t, session.login)));
  return { login: session.login, teams: teams.filter((_, i) => checks[i]) };
}
