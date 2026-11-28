import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { ReleaseList } from "@/features/releases/ReleaseList";
import { getReportSource } from "@/lib/data";

interface Props {
  params: Promise<{ repo: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Releases · ${decodeURIComponent((await params).repo)}` };
}

export default async function ReleasesPage({ params }: Props) {
  const monorepo = await requireMonorepo((await params).repo);
  const releases = await getReportSource().listReleases(monorepo.name);
  return (
    <>
      <PageHeader title={`Releases de ${monorepo.name}`}>
        <span className="mono">{monorepo.repo}</span>
      </PageHeader>
      <Panel title="Releases" hint="Releases do GitHub: candidatas (rc) e versões liberadas." flush>
        <ReleaseList releases={releases} />
      </Panel>
    </>
  );
}
