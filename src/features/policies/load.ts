import { cache } from "react";
import { getReportSource } from "@/lib/data";
import type { PoliciesData } from "@/lib/data/policies";
import { mergePolicies, type PolicyRow } from "./merge";

export interface PoliciesState extends PoliciesData {
  rows: PolicyRow[];
}

/** Catálogo + relatório, já juntos; uma leitura por requisição. Nunca lança. */
export const loadPolicies = cache(async (): Promise<PoliciesState> => {
  try {
    const data = await getReportSource().getPolicies();
    const rows = data.catalog ? mergePolicies(data.catalog, data.compliance) : [];
    return { ...data, rows };
  } catch (error) {
    const message = (error as Error).message;
    return { catalog: null, compliance: null, source: null, error: message, rows: [] };
  }
});
