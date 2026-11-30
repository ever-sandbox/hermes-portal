import type { Metadata } from "next";
import { requireAdmin } from "@/features/policies/guard";
import { loadPolicies } from "@/features/policies/load";
import { PoliciesHomeView } from "@/features/policies/PoliciesHomeView";

export const metadata: Metadata = { title: "Políticas" };

/** Organizações auditadas: só admins com a flag ligada (os demais recebem 404). */
export default async function PoliciesPage() {
  await requireAdmin();
  return <PoliciesHomeView state={await loadPolicies()} />;
}
