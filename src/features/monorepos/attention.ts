import { pendingItems, type PendingItem } from "@/features/delivery/PendingPromotions";
import type { CandidateRow } from "@/features/releases/CandidateTable";
import type { CandidateState } from "@/features/releases/candidates";
import { teamSlug } from "@/features/teams/derive";
import type { MonorepoData } from "./load";

/**
 * "Meus monorepos": os times que definem o escopo da lista quando a URL não traz `?time=`.
 *
 * TODO(login): o login com GitHub (OAuth) está desligado por enquanto. Quando ligar, devolver
 * aqui os slugs dos times da pessoa logada (sessão + `GET /user/teams`), para a lista e o painel
 * "Precisa de atenção" abrirem já nos monorepos dela. Hoje não há identidade: o escopo padrão é
 * vazio (todos os monorepos) e o filtro de time da URL manda.
 */
export async function viewerTeams(): Promise<string[]> {
  return [];
}

/** Times do escopo: o filtro da URL, senão os times de quem está vendo. */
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
