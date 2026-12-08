import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { MetricsOverview } from "@/features/metrics/MetricsOverview";

export const metadata: Metadata = { title: "Métricas" };

export default function MetricsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MetricsOverview />
    </Suspense>
  );
}
