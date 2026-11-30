import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { MonorepoFrame } from "@/features/monorepos/MonorepoFrame";
import { CandidatesSection } from "@/features/monorepos/MonorepoSections";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { sectionMetadata } from "@/features/monorepos/section-page";

interface Props {
  params: Promise<{ repo: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return sectionMetadata((await params).repo, "candidatas");
}

export default async function CandidatesPage({ params }: Props) {
  const monorepo = await requireMonorepo((await params).repo);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MonorepoFrame monorepo={monorepo} section="candidatas">
        {(data) => <CandidatesSection data={data} />}
      </MonorepoFrame>
    </Suspense>
  );
}
