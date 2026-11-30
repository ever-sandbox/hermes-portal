import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { Panel } from "@/components/ui/Panel";
import { MonorepoFrame } from "@/features/monorepos/MonorepoFrame";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { sectionMetadata } from "@/features/monorepos/section-page";
import { ReleaseList } from "@/features/releases/ReleaseList";
import { getReportSource } from "@/lib/data";

interface Props {
  params: Promise<{ repo: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return sectionMetadata((await params).repo, "releases");
}

export default async function ReleasesPage({ params }: Props) {
  const monorepo = await requireMonorepo((await params).repo);
  const releases = await getReportSource().listReleases(monorepo.name);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MonorepoFrame monorepo={monorepo} section="releases">
        {() => (
          <Panel
            title="Releases"
            hint="Releases do GitHub: candidatas (rc) e versões liberadas."
            flush
          >
            <ReleaseList releases={releases} />
          </Panel>
        )}
      </MonorepoFrame>
    </Suspense>
  );
}
