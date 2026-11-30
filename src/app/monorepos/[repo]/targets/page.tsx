import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { MonorepoFrame } from "@/features/monorepos/MonorepoFrame";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { sectionMetadata } from "@/features/monorepos/section-page";
import { parseTargetFilters } from "@/features/targets/filters";
import { TargetsView } from "@/features/targets/TargetsView";

interface Props {
  params: Promise<{ repo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return sectionMetadata((await params).repo, "targets");
}

export default async function TargetsPage({ params, searchParams }: Props) {
  const monorepo = await requireMonorepo((await params).repo);
  const filters = parseTargetFilters(await searchParams);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MonorepoFrame monorepo={monorepo} section="targets">
        {(data) => <TargetsView data={data} filters={filters} />}
      </MonorepoFrame>
    </Suspense>
  );
}
