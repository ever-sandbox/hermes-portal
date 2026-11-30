import type { Metadata } from "next";
import { requireAdmin } from "@/features/policies/guard";
import { loadPolicies } from "@/features/policies/load";
import { parsePolicyFilters } from "@/features/policies/merge";
import { PoliciesView } from "@/features/policies/PoliciesView";

export const metadata: Metadata = { title: "Políticas" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Políticas da organização: só admins (os demais recebem 404). */
export default async function PoliciesPage({ searchParams }: Props) {
  await requireAdmin();
  const [state, query] = await Promise.all([loadPolicies(), searchParams]);
  return <PoliciesView state={state} filters={parsePolicyFilters(query)} />;
}
