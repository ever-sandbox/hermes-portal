import "server-only";
import type { Approval, CheckState, MergeState, PromotionPullRequest } from "@/lib/data/delivery";
import { parsePromotionTitle } from "@/lib/data/parse-delivery";

/** Etiqueta que vale como aprovação de produção no modo dev do engine. */
export const APPROVAL_LABEL = "hermes:aprovado";
/** Nome do check exigido (status do commit publicado pelo workflow do Hermes). */
export const HERMES_CI = "Hermes CI";

interface RawUser {
  login: string;
}

export interface RawPull {
  number: number;
  title: string;
  html_url: string;
  state: string;
  draft?: boolean;
  user: RawUser | null;
  created_at: string;
  merged_at: string | null;
  labels: Array<{ name?: string } | string>;
  auto_merge?: unknown;
}

/** PR do Hermes sem os detalhes (aprovações, CI); `null` se o título não for do Hermes. */
export function toPromotion(raw: RawPull): PromotionPullRequest | null {
  const parsed = parsePromotionTitle(raw.title);
  if (!parsed) return null;
  let state: PromotionPullRequest["state"] = "open";
  if (raw.merged_at) state = "merged";
  else if (raw.state === "closed") state = "closed";
  return {
    number: raw.number,
    title: raw.title,
    url: raw.html_url,
    ...parsed,
    state,
    draft: raw.draft === true,
    author: raw.user?.login ?? null,
    createdAt: raw.created_at,
    mergedAt: raw.merged_at,
    mergedBy: null,
    labels: raw.labels.map((l) => (typeof l === "string" ? l : (l.name ?? ""))).filter(Boolean),
    approvals: [],
    hermesCi: "missing",
    mergeState: "unknown",
    autoMerge: Boolean(raw.auto_merge),
    targets: [],
  };
}

export interface RawReview {
  user: RawUser | null;
  state: string;
  submitted_at?: string | null;
}

/** Última revisão de cada pessoa; ficam as que estão APPROVED (como o engine conta). */
export function reviewApprovals(reviews: RawReview[]): Approval[] {
  const latest = new Map<string, RawReview>();
  for (const review of reviews) {
    if (review.user && review.state !== "COMMENTED") latest.set(review.user.login, review);
  }
  return [...latest.entries()]
    .filter(([, review]) => review.state === "APPROVED")
    .map(([user, review]) => ({ user, via: "review", at: review.submitted_at ?? null }));
}

export interface RawIssueEvent {
  event: string;
  actor: RawUser | null;
  label?: { name: string } | null;
  created_at: string;
}

/** Quem colocou a etiqueta de aprovação e não a tirou depois (em ordem cronológica). */
export function labelApprovals(events: RawIssueEvent[]): Approval[] {
  const current = new Map<string, string>();
  for (const event of events) {
    if (event.label?.name !== APPROVAL_LABEL || !event.actor) continue;
    if (event.event === "labeled") current.set(event.actor.login, event.created_at);
    if (event.event === "unlabeled") current.clear();
  }
  return [...current.entries()].map(([user, at]) => ({ user, via: "label", at }));
}

export interface RawStatus {
  context: string;
  state: string;
}

export interface RawCheckRun {
  name: string;
  status: string;
  conclusion: string | null;
}

function fromStatus(state: string): CheckState {
  if (state === "success") return "success";
  return state === "pending" ? "pending" : "failure";
}

function fromCheckRun(run: RawCheckRun): CheckState {
  if (run.status !== "completed") return "pending";
  return run.conclusion === "success" ? "success" : "failure";
}

/** Estado do `Hermes CI`: o status do commit vence; senão o check run de mesmo nome. */
export function hermesCiState(statuses: RawStatus[], checkRuns: RawCheckRun[]): CheckState {
  const status = statuses.find((s) => s.context === HERMES_CI);
  if (status) return fromStatus(status.state);
  const run = checkRuns.find((r) => r.name === HERMES_CI);
  if (run) return fromCheckRun(run);
  // O status só é publicado no fim; com jobs do workflow ainda rodando, está a caminho.
  return checkRuns.some((r) => r.status !== "completed") ? "pending" : "missing";
}

const MERGE_STATES: Record<string, MergeState> = {
  clean: "clean",
  unstable: "clean",
  has_hooks: "clean",
  dirty: "conflict",
  behind: "behind",
  blocked: "blocked",
};

export function toMergeState(raw: string | null | undefined): MergeState {
  return (raw && MERGE_STATES[raw]) || "unknown";
}
