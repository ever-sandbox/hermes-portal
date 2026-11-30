import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/features/policies/guard";
import { loadPolicies } from "@/features/policies/load";
import { PolicyRuleView } from "@/features/policies/PolicyRuleView";

interface Props {
  params: Promise<{ id: string }>;
}

function ruleId(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Política ${ruleId((await params).id)}` };
}

/** Detalhe de uma regra: só admins; regra fora do catálogo também é 404. */
export default async function PolicyRulePage({ params }: Props) {
  await requireAdmin();
  const id = ruleId((await params).id);
  const state = await loadPolicies();
  const row = state.rows.find((r) => r.id === id);
  if (!row) notFound();
  return <PolicyRuleView state={state} row={row} />;
}
