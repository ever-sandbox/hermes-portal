import type { DeliveryData, PromotionPullRequest } from "@/lib/data/types";
import type { CandidateAcceptance, CandidateManifest, CandidateTarget } from "@/lib/data/releases";
import type { Tone } from "@/lib/labels";

/** Estado da candidata no ciclo do engine (ADR 0012). */
export type CandidateState =
  "awaiting" | "accepted" | "in-prod" | "released" | "superseded" | "rejected";

export const CANDIDATE_STATE_LABEL: Record<CandidateState, string> = {
  awaiting: "aguardando aceite",
  accepted: "aceita",
  "in-prod": "em prod",
  released: "liberada (substituída em prod)",
  superseded: "substituída",
  rejected: "reprovada",
};

export const CANDIDATE_STATE_TONE: Record<CandidateState, Tone> = {
  awaiting: "warn",
  accepted: "warn",
  "in-prod": "ok",
  released: "neutral",
  superseded: "neutral",
  rejected: "bad",
};

export interface CandidateView {
  /** Chave estável: PR da candidata (números de candidata se repetem até o merge). */
  key: string;
  number: number;
  from: string | null;
  to: string | null;
  targets: CandidateTarget[];
  state: CandidateState;
  pr: PromotionPullRequest | null;
  prodPr: PromotionPullRequest | null;
  acceptance: CandidateAcceptance | null;
  /** Do registro de aceite; antes dele, de quem aprovou o PR da candidata. */
  acceptedBy: string[];
  createdAt: string | null;
}

/** Etiqueta que o engine (v0.14+) põe no PR que ele fecha ao abrir uma candidata mais nova. */
export const SUPERSEDED_LABEL = "hermes:substituido";

/** Fechada pelo Hermes com a etiqueta = substituída; fechada sem ela = reprovada. */
function closedState(pr: PromotionPullRequest): CandidateState {
  return pr.labels.includes(SUPERSEDED_LABEL) ? "superseded" : "rejected";
}

function mergedState(
  targets: CandidateTarget[],
  acceptance: CandidateAcceptance | null,
  current: (target: string) => string | null,
): CandidateState {
  if (!acceptance) return "accepted";
  const live = targets.length > 0 && targets.every((t) => current(t.target) === t.digest);
  return live ? "in-prod" : "released";
}

interface Context {
  data: DeliveryData;
  prs: PromotionPullRequest[];
  current: (env: string, target: string) => string | null;
}

function stateOf(
  ctx: Context,
  pr: PromotionPullRequest | null,
  merged: boolean,
  view: Pick<CandidateView, "targets" | "acceptance" | "to">,
): CandidateState {
  const { to, targets, acceptance } = view;
  if (merged) return mergedState(targets, acceptance, (t) => (to ? ctx.current(to, t) : null));
  return pr?.state === "closed" ? closedState(pr) : "awaiting";
}

/** Número, destino e alvos: do manifesto quando houver, senão do título do PR. */
function identity(pr: PromotionPullRequest | null, manifest: CandidateManifest | null) {
  if (manifest) {
    const { number, from, to, targets } = manifest;
    return { number, from, to, targets, merged: pr ? pr.state === "merged" : manifest.merged };
  }
  return {
    number: pr?.candidate ?? 0,
    from: null,
    to: pr?.environment ?? null,
    targets: [],
    merged: pr?.state === "merged",
  };
}

function acceptedBy(acceptance: CandidateAcceptance | null, pr: PromotionPullRequest | null) {
  if (acceptance) return acceptance.acceptedBy;
  return pr ? pr.approvals.map((a) => a.user) : [];
}

function buildView(
  ctx: Context,
  pr: PromotionPullRequest | null,
  manifest: CandidateManifest | null,
): CandidateView {
  const { number, from, to, targets, merged } = identity(pr, manifest);
  const found = ctx.data.acceptances.find((a) => a.number === number);
  const acceptance = merged && found ? found : null;
  const prodNumber = acceptance?.prodPrNumber;
  return {
    key: pr ? `pr-${pr.number}` : `n-${number}`,
    number,
    from,
    to,
    targets,
    state: stateOf(ctx, pr, merged, { targets, acceptance, to }),
    pr,
    prodPr: ctx.data.promotions.find((p) => p.number === prodNumber) ?? null,
    acceptance,
    acceptedBy: acceptedBy(acceptance, pr),
    createdAt: pr ? pr.createdAt : null,
  };
}

/**
 * Junta PRs de candidata, manifestos e registros de aceite. `current(target)` dá o digest
 * atual do target no ambiente de destino (para dizer se a candidata ainda está em prod).
 */
export function deriveCandidates(
  data: DeliveryData,
  current: (env: string, target: string) => string | null,
): CandidateView[] {
  const prs = data.promotions.filter((p) => p.kind === "candidate");
  const byPr = new Map(data.candidates.flatMap((c) => (c.prNumber ? [[c.prNumber, c]] : [])));
  const orphanManifests = data.candidates.filter(
    (c) => c.prNumber === null || !prs.some((p) => p.number === c.prNumber),
  );
  const ctx: Context = { data, prs, current };
  const views = [
    ...prs.map((pr) => buildView(ctx, pr, byPr.get(pr.number) ?? null)),
    ...orphanManifests.map((manifest) => buildView(ctx, null, manifest)),
  ];
  return views.sort(
    (a, b) => b.number - a.number || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
  );
}

/** Candidata aceita que levou este digest a este ambiente (a mais recente). */
export function candidateFor(
  candidates: CandidateView[],
  env: string,
  target: string,
  digest: string | null,
  recorded: number | null = null,
): CandidateView | null {
  if (!digest) return null;
  const matches = candidates.filter(
    (c) =>
      c.to === env &&
      c.acceptance !== null &&
      c.targets.some((t) => t.target === target && t.digest === digest),
  );
  // A origem grava a candidata (engine v0.14+); sem ela, a mais nova com o digest.
  return matches.find((c) => c.number === recorded) ?? matches[0] ?? null;
}
