import type { DeliveryCell, DeliveryEnvironment, DeliveryView } from "@/features/delivery/derive";
import type { PromotionPullRequest } from "@/lib/data/types";
import { versionOf, type VersionInfo } from "./versions";
import type { WaitingAction } from "./waiting";

/** Uma célula da matriz target × ambiente: versão, digest e quando/como entrou. */
export interface MatrixCell {
  environment: string;
  version: VersionInfo;
  /** Data em que o digest entrou (merge do PR, senão o commit do overlay). */
  enteredAt: string | null;
  /** PR que levou o digest (detalhado), se conhecido. */
  pullRequest: PromotionPullRequest | null;
  /** Número do PR citado no commit, quando o PR não foi detalhado. */
  prNumber: number | null;
  rollback: boolean;
  /** PR aberto que vai trocar esta célula. */
  incoming: PromotionPullRequest | null;
  /** O PR a caminho espera uma ação de quem está no portal ("esperando você"). */
  waiting: WaitingAction | null;
}

export interface MatrixRow {
  target: string;
  cells: MatrixCell[];
}

/** Quando e por qual PR o digest entrou. */
function entry(cell: DeliveryCell): Pick<MatrixCell, "enteredAt" | "pullRequest" | "prNumber"> {
  const pr = cell.pullRequest;
  const change = cell.change;
  return {
    enteredAt: pr?.mergedAt ?? change?.committedAt ?? null,
    pullRequest: pr,
    prNumber: pr?.number ?? change?.prNumber ?? null,
  };
}

const NO_ENTRY = { enteredAt: null, pullRequest: null, prNumber: null };

type WaitingOf = (pr: PromotionPullRequest) => WaitingAction | null;

function cellOf(
  env: DeliveryEnvironment,
  target: string,
  view: DeliveryView,
  waitingOf: WaitingOf,
): MatrixCell {
  const cell = env.cells.find((c) => c.target === target);
  const incoming = cell?.incoming ?? null;
  return {
    environment: env.config.name,
    version: versionOf(cell, env.config.production, view.candidates),
    rollback: Boolean(cell?.rollback),
    incoming,
    waiting: incoming ? waitingOf(incoming) : null,
    ...(cell?.digest ? entry(cell) : NO_ENTRY),
  };
}

/** Matriz de versões: linhas = targets, colunas = ambientes na ordem do ciclo. */
export function versionMatrix(
  view: DeliveryView,
  only?: string,
  waitingOf: WaitingOf = () => null,
): MatrixRow[] {
  const targets = only ? view.targets.filter((t) => t === only) : view.targets;
  return targets.map((target) => ({
    target,
    cells: view.environments.map((env) => cellOf(env, target, view, waitingOf)),
  }));
}
