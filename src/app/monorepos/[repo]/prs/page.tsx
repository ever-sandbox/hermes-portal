import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { MonorepoFrame } from "@/features/monorepos/MonorepoFrame";
import { PullRequestsSection } from "@/features/monorepos/MonorepoSections";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { sectionMetadata } from "@/features/monorepos/section-page";

interface Props {
  params: Promise<{ repo: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return sectionMetadata((await params).repo, "prs");
}

export default async function PullRequestsPage({ params }: Props) {
  const monorepo = await requireMonorepo((await params).repo);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MonorepoFrame monorepo={monorepo} section="prs">
        {(data) => <PullRequestsSection data={data} />}
      </MonorepoFrame>
    </Suspense>
  );
}
