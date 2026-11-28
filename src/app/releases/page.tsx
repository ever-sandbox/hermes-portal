import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { ReleaseList } from "@/features/releases/ReleaseList";
import { getReportSource } from "@/lib/data";

export const metadata: Metadata = { title: "Releases" };

export default async function AllReleasesPage() {
  const source = getReportSource();
  const monorepos = await source.listMonorepos();
  const lists = await Promise.all(
    monorepos.map(async (p) =>
      (await source.listReleases(p.name)).map((r) => ({ ...r, monorepo: p.name })),
    ),
  );
  const releases = lists
    .flat()
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  return (
    <>
      <PageHeader title="Releases">
        Releases de todos os monorepos, da mais recente para a mais antiga.
      </PageHeader>
      <Panel title="Todas as releases" flush>
        <ReleaseList releases={releases} />
      </Panel>
    </>
  );
}
