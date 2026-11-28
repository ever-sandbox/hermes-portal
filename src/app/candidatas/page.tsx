import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { loadPortal } from "@/features/monorepos/load";
import { CandidateTable } from "@/features/releases/CandidateTable";

export const metadata: Metadata = { title: "Candidatas" };

/** Visão cruzada das candidatas (UAT) de todos os monorepos. */
export default async function CandidatesPage() {
  const { monorepos } = await loadPortal();
  const rows = monorepos
    .flatMap((m) => m.delivery.candidates.map((c) => ({ ...c, monorepo: m.monorepo.name })))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return (
    <>
      <PageHeader title="Candidatas">
        O que foi congelado para produção, quem aceitou (UAT) e se já está em prod, em todos os
        monorepos.
      </PageHeader>
      <Panel title="Todas as candidatas" flush>
        <CandidateTable rows={rows} showMonorepo />
      </Panel>
    </>
  );
}
