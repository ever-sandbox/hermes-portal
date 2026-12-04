import { unstable_rethrow } from "next/navigation";
import { viewerSource } from "@/lib/data";
import type { RunRecord, SecurityLevel } from "@/lib/data/types";

export interface SecurityContext {
  sbomUrl: string | null;
  /** `null` quando o relatório (engine v0.12+) diz que a execução não gerou SBOM. */
  sbomPath: string | null | undefined;
  level: SecurityLevel | null;
  mode: string | null;
  /** `report`: aplicado na execução (v0.12+); `config`: `hermes.yml` atual (reserva). */
  levelSource: "report" | "config" | null;
}

/**
 * Nível e modo: os efetivos gravados no relatório (`security`, engine v0.12+) ou, em relatórios
 * antigos, os do `hermes.yml` atual. SBOM: o artefato da execução e o caminho do relatório.
 */
export async function loadSecurityContext(run: RunRecord): Promise<SecurityContext> {
  const { security, sbom } = run.report;
  const sbomPath = sbom === undefined ? undefined : (sbom?.path ?? null);
  const base = { sbomUrl: run.sbomUrl, sbomPath };
  if (security) {
    return { ...base, level: security.level, mode: security.mode, levelSource: "report" };
  }
  return { ...base, ...(await configLevel(run.monorepo)) };
}

async function configLevel(monorepo: string) {
  try {
    const { config } = await (await viewerSource()).getDelivery(monorepo);
    const level = config?.securityLevel ?? null;
    const mode = config?.securityMode ?? null;
    return { level, mode, levelSource: level ? ("config" as const) : null };
  } catch (error) {
    unstable_rethrow(error);
    return { level: null, mode: null, levelSource: null };
  }
}
