import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { TeamsView } from "@/features/teams/TeamsView";

export const metadata: Metadata = { title: "Times" };

export default function TeamsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamsView />
    </Suspense>
  );
}
