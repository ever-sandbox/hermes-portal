import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { parseTargetFilters } from "@/features/targets/filters";
import { TargetsView } from "@/features/targets/TargetsView";

export const metadata: Metadata = { title: "Targets" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function TargetsPage({ searchParams }: Props) {
  const filters = parseTargetFilters(await searchParams);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TargetsView filters={filters} />
    </Suspense>
  );
}
