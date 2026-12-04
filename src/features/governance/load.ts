import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { viewerSource } from "@/lib/data";
import { devModeStatus, type DevModeStatus } from "@/lib/data/parse-delivery";
import type { RepoConfig } from "@/lib/data/delivery";
import type { Governance } from "@/lib/data/types";
import { repoDevMode, type RepoDevModeState } from "./dev-mode";

export interface GovernanceState {
  governance: Governance;
  status: DevModeStatus;
  /** Data de hoje (UTC, AAAA-MM-DD) usada na avaliação. */
  today: string;
}

/** Governança da org com o estado do modo dev; uma leitura por requisição. */
export const loadGovernance = cache(async (): Promise<GovernanceState> => {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const governance = await (await viewerSource()).getGovernance();
    return { governance, status: devModeStatus(governance.devMode, today), today };
  } catch (error) {
    unstable_rethrow(error);
    const governance = {
      devMode: null,
      repoDevModeAllowed: false,
      admins: [],
      source: null,
      error: (error as Error).message,
    };
    return { governance, status: "off", today };
  }
});

/** Modo dev efetivo de um repo a partir do `hermes.yml` dele e da governança da org. */
export function repoDevModeFor(
  state: GovernanceState,
  config: RepoConfig | null,
): RepoDevModeState {
  const { governance, today } = state;
  return repoDevMode(
    {
      org: governance.devMode,
      repo: config?.devMode ?? null,
      repoAllowed: governance.repoDevModeAllowed,
    },
    today,
  );
}
