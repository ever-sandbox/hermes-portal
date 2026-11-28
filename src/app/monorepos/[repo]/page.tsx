import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { pickTab } from "@/components/ui/Tabs";
import { MONOREPO_TABS, MonorepoView } from "@/features/monorepos/MonorepoView";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";

interface Props {
  params: Promise<{ repo: string }>;
  searchParams: Promise<{ aba?: string | string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: decodeURIComponent((await params).repo) };
}

export default async function MonorepoPage({ params, searchParams }: Props) {
  // Monorepo desconhecido responde 404 antes de qualquer streaming.
  const monorepo = await requireMonorepo((await params).repo);
  const tab = pickTab((await searchParams).aba, MONOREPO_TABS);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MonorepoView monorepo={monorepo} tab={tab} />
    </Suspense>
  );
}
