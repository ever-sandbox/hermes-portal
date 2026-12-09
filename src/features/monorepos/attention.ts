import { pendingItems, type PendingItem } from "@/features/delivery/PendingPromotions";
import type { CandidateRow } from "@/features/releases/CandidateTable";
import type { CandidateState } from "@/features/releases/candidates";
import { teamSlug } from "@/features/teams/derive";
import type { MonorepoData } from "./load";

/** Times do escopo: o filtro de time da URL, senão os times de quem está vendo ("Meus"). */
export function teamScope(fromUrl: string[], viewer: string[]): string[] {
  return fromUrl.length > 0 ? fromUrl : viewer;
}

export function inScope(monorepos: MonorepoData[], teams: string[]): MonorepoData[] {
  return teams.length === 0 ? monorepos : monorepos.filter((m) => teams.includes(teamSlug(m.team)));
}

/** Candidatas que ainda pedem ação: aceite (UAT) ou a ida para produção. */
const OPEN_CANDIDATE: readonly CandidateState[] = ["awaiting", "accepted"];

export interface Attention {
  pending: PendingItem[];
  candidates: CandidateRow[];
}

/** O que pede atenção em vários monorepos: PRs de promoção abertos e candidatas em andamento. */
export function attentionItems(monorepos: MonorepoData[]): Attention {
  const pending = monorepos.flatMap((m) =>
    pendingItems(
      m.monorepo.name,
      m.delivery.pending,
      m.delivery.environments.map((e) => e.config),
      m.delivery.candidates,
    ),
  );
  const candidates = monorepos
    .flatMap((m) => m.delivery.candidates.map((c) => ({ ...c, monorepo: m.monorepo.name })))
    .filter((c) => OPEN_CANDIDATE.includes(c.state))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return { pending, candidates };
}
