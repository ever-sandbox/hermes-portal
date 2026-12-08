import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { MetricsDetail } from "@/features/metrics/MetricsDetail";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";

interface Props {
  params: Promise<{ repo: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Métricas · ${decodeURIComponent((await params).repo)}` };
}

export default async function MonorepoMetricsPage({ params }: Props) {
  // Monorepo desconhecido (ou que a pessoa não lê) responde 404 antes do streaming.
  const monorepo = await requireMonorepo((await params).repo);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MetricsDetail monorepo={monorepo} />
    </Suspense>
  );
}
