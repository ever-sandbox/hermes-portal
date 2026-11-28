import { getReportSource } from "@/lib/data";
import type { RunRecord, SecurityLevel } from "@/lib/data/types";

export interface SecurityContext {
  sbomUrl: string | null;
  level: SecurityLevel | null;
  mode: string | null;
}

/** Nível do `hermes.yml` atual e o SBOM da execução; sem hermes.yml, nível desconhecido. */
export async function loadSecurityContext(run: RunRecord): Promise<SecurityContext> {
  try {
    const { config } = await getReportSource().getDelivery(run.monorepo);
    return {
      sbomUrl: run.sbomUrl,
      level: config?.securityLevel ?? null,
      mode: config?.securityMode ?? null,
    };
  } catch {
    return { sbomUrl: run.sbomUrl, level: null, mode: null };
  }
}
