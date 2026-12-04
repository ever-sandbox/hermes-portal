import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { viewerSource } from "@/lib/data";
import { EMPTY_POLICIES, type OrgPolicies, type PoliciesData } from "@/lib/data/policies";
import { canSeePolicies } from "./flag";
import { mergePolicies, type PolicyRow } from "./merge";

/** Uma org com o catálogo efetivo já junto da auditoria dela. */
export interface OrgState extends OrgPolicies {
  rows: PolicyRow[];
}

export interface PoliciesState extends Omit<PoliciesData, "orgs"> {
  orgs: OrgState[];
}

export function withRows(org: OrgPolicies): OrgState {
  return { ...org, rows: org.catalog ? mergePolicies(org.catalog, org.compliance) : [] };
}

/** Todas as orgs, já juntas; uma leitura por requisição. Nunca lança. */
export const loadPolicies = cache(async (): Promise<PoliciesState> => {
  // De novo aqui, não só na página: dados de políticas só saem para admin com a flag ligada.
  if (!(await canSeePolicies())) return { ...EMPTY_POLICIES, orgs: [] };
  try {
    const data = await (await viewerSource()).getPolicies();
    return { ...data, orgs: data.orgs.map(withRows) };
  } catch (error) {
    unstable_rethrow(error);
    return { catalog: null, orgs: [], source: null, error: (error as Error).message };
  }
});

/** Org pelo nome (sem diferenciar caixa, como no GitHub); `null` = não auditada. */
export function findOrg(state: Pick<PoliciesState, "orgs">, org: string): OrgState | null {
  const wanted = org.toLowerCase();
  return state.orgs.find((item) => item.org.toLowerCase() === wanted) ?? null;
}
