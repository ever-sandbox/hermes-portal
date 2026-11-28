import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { RunList } from "@/features/runs/RunList";
import { getReportSource } from "@/lib/data";
import { sortRuns } from "@/lib/data/sort";

export const metadata: Metadata = { title: "Execuções" };

export default async function AllRunsPage() {
  const source = getReportSource();
  const monorepos = await source.listMonorepos();
  const runs = sortRuns((await Promise.all(monorepos.map((p) => source.listRuns(p.name)))).flat());
  return (
    <>
      <PageHeader title="Execuções">
        Relatórios do Hermes de todos os monorepos, da mais recente para a mais antiga.
      </PageHeader>
      <Panel title="Todas as execuções" flush>
        <RunList runs={runs} showMonorepo />
      </Panel>
    </>
  );
}
