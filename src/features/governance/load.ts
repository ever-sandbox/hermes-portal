import { cache } from "react";
import { getReportSource } from "@/lib/data";
import { devModeStatus, type DevModeStatus } from "@/lib/data/parse-delivery";
import type { Governance } from "@/lib/data/types";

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
    const governance = await getReportSource().getGovernance();
    return { governance, status: devModeStatus(governance.devMode, today), today };
  } catch (error) {
    const governance = { devMode: null, source: null, error: (error as Error).message };
    return { governance, status: "off", today };
  }
});
