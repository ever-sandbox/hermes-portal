import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { parseFilters } from "@/features/monorepos/filters";
import { MonoreposView } from "@/features/monorepos/MonoreposView";

export const metadata: Metadata = { title: "Monorepos" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function MonoreposPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MonoreposView filters={filters} />
    </Suspense>
  );
}
