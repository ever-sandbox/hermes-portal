import { unstable_rethrow } from "next/navigation";
import { deriveDelivery, type DeliveryView } from "@/features/delivery/derive";
import { listTargets, type TargetSummary } from "@/features/targets/derive";
import { teamFor } from "@/features/teams/derive";
import { viewerSource } from "@/lib/data";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import type { DeliveryData, Monorepo, RunRecord, Team, TeamDirectory } from "@/lib/data/types";
import { errorFields, log } from "@/lib/log";
import { loadTeams } from "@/features/teams/load";
import { loadMainHealth } from "@/features/trunk/load";
import { summarizeMonorepo, type MonorepoSummary } from "./summary";

export interface MonorepoData {
  monorepo: Monorepo;
  team: Team | null;
  runs: RunRecord[];
  delivery: DeliveryView;
  /** Falha ao ler overlays/PRs do GitHub: a página mostra o motivo e segue com o resto. */
  deliveryError: string | null;
  summary: MonorepoSummary;
  targets: TargetSummary[];
}

export interface PortalData {
  teams: Team[];
  /** De onde vieram os times e, se degradou, por quê. */
  teamsOrigin: TeamDirectory["origin"];
  teamsNotice: string | null;
  monorepos: MonorepoData[];
}

async function safeDelivery(monorepo: string): Promise<[DeliveryData, string | null]> {
  try {
    return [await (await viewerSource()).getDelivery(monorepo), null];
  } catch (error) {
    unstable_rethrow(error);
    log("warn", "delivery.unavailable", { monorepo, ...errorFields(error) });
    return [
      EMPTY_DELIVERY,
      `não foi possível ler as versões implantadas e os PRs de promoção: ${(error as Error).message}`,
    ];
  }
}

/** Carrega um monorepo com execuções, overlays, PRs do Hermes, resumo e targets. */
export async function loadMonorepo(monorepo: Monorepo, teams: Team[]): Promise<MonorepoData> {
  const [runs, [raw, deliveryError], main] = await Promise.all([
    (await viewerSource()).listRuns(monorepo.name),
    safeDelivery(monorepo.name),
    loadMainHealth(monorepo.name),
  ]);
  const team = teamFor(monorepo, teams);
  const delivery = deriveDelivery(runs, raw);
  return {
    monorepo,
    team,
    runs,
    delivery,
    deliveryError,
    summary: summarizeMonorepo(monorepo, runs, raw, team, main),
    targets: listTargets(monorepo.name, team, runs, delivery),
  };
}

/** Tudo o que as visões gerais precisam (times, monorepos e targets), em paralelo. */
export async function loadPortal(): Promise<PortalData> {
  const source = await viewerSource();
  const [monorepos, directory] = await Promise.all([source.listMonorepos(), loadTeams()]);
  const { teams, origin, notice } = directory;
  return {
    teams,
    teamsOrigin: origin,
    teamsNotice: notice,
    monorepos: await Promise.all(monorepos.map((m) => loadMonorepo(m, teams))),
  };
}

/** Resumo de todos os monorepos. */
export async function loadSummaries(): Promise<{ teams: Team[]; summaries: MonorepoSummary[] }> {
  const { teams, monorepos } = await loadPortal();
  return { teams, summaries: monorepos.map((m) => m.summary) };
}
