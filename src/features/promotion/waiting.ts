import { acceptorsOf, isReady, pendingRequirements } from "@/features/delivery/requirements";
import type { EnvironmentConfig, PromotionPullRequest } from "@/lib/data/types";

/**
 * "Esperando você": o PR aberto do Hermes só anda com uma ação de quem está no portal. Usa as
 * mesmas regras do checklist de pendências (`requirements.ts`, espelho do engine):
 * - aceite (UAT) da candidata: quem está em `aceite` (vazio: `aprovadores`);
 * - aprovação de produção: quem está em `aprovadores`;
 * - merge manual (ambiente não automático, tudo o mais pronto): qualquer pessoa com escrita.
 * O autor não conta como aprovador fora do modo dev. Lista vazia = qualquer revisor, como no
 * checklist. Quem participou da mudança (quatro olhos, ADR 0030) o portal não sabe: o engine
 * ainda pode recusar.
 */

export type WaitingAction = "acceptance" | "approval" | "merge";

export type WaitingOf = (pr: PromotionPullRequest) => WaitingAction | null;

export const WAITING_LABEL: Record<WaitingAction, string> = {
  acceptance: "esperando seu aceite",
  approval: "esperando sua aprovação",
  merge: "esperando seu merge",
};

export interface WaitingViewer {
  login: string;
  canWrite: boolean;
  /** Times (`org*time`, minúsculas) das listas de aprovadores dos quais a pessoa é membro. */
  teams: ReadonlySet<string>;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** A pessoa está na lista (login ou time `org*time`)? Lista vazia: qualquer revisor. */
export function listed(entries: string[], viewer: WaitingViewer): boolean {
  if (entries.length === 0) return true;
  return entries.some((entry) =>
    entry.includes("*") ? viewer.teams.has(entry.toLowerCase()) : same(entry, viewer.login),
  );
}

/** Times `org*time` citados como aprovadores ou aceite nos ambientes (para conferir antes). */
export function approverTeams(envs: EnvironmentConfig[]): Array<{ org: string; team: string }> {
  const entries = new Set(
    envs.flatMap((e) => [...e.approvers, ...acceptorsOf(e)]).filter((a) => a.includes("*")),
  );
  return [...entries].flatMap((entry) => {
    const [org = "", team = ""] = entry.split("*");
    return org && team ? [{ org, team }] : [];
  });
}

/** Aprovação ou aceite que falta: a pessoa pode dar? (o autor só no modo dev) */
function canSignOff(
  pr: PromotionPullRequest,
  env: EnvironmentConfig | null,
  viewer: WaitingViewer,
  devMode: boolean,
): boolean {
  const author = pr.author !== null && same(pr.author, viewer.login);
  if (author && !devMode) return false;
  return listed(pr.kind === "candidate" ? acceptorsOf(env) : (env?.approvers ?? []), viewer);
}

/** Merge manual com tudo pronto: qualquer pessoa com escrita. */
function canMerge(
  pr: PromotionPullRequest,
  env: EnvironmentConfig | null,
  viewer: WaitingViewer,
  ready: boolean,
): boolean {
  const automatic = pr.autoMerge || Boolean(env?.automatic);
  return !automatic && viewer.canWrite && ready;
}

/** O que o PR espera da pessoa, ou `null` se não espera nada dela agora. */
export function waitingFor(
  pr: PromotionPullRequest,
  env: EnvironmentConfig | null,
  viewer: WaitingViewer | null,
  devMode: boolean,
): WaitingAction | null {
  if (!viewer || pr.state !== "open" || pr.draft) return null;
  const requirements = pendingRequirements(pr, env, devMode);
  const gate = requirements.find((r) => r.id === "acceptance" || r.id === "approval");
  if (gate && gate.tone !== "ok") {
    if (!canSignOff(pr, env, viewer, devMode)) return null;
    return gate.id === "acceptance" ? "acceptance" : "approval";
  }
  return canMerge(pr, env, viewer, isReady(requirements)) ? "merge" : null;
}
