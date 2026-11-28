import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { firstParam } from "@/features/monorepos/filters";
import { OverviewView } from "@/features/overview/OverviewView";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: Props) {
  const team = firstParam((await searchParams).time);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OverviewView team={/^[a-z0-9-]{1,40}$/.test(team) ? team : ""} />
    </Suspense>
  );
}
