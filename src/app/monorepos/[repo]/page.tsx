import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { MonorepoFrame } from "@/features/monorepos/MonorepoFrame";
import { OverviewSection } from "@/features/monorepos/MonorepoSections";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { sectionMetadata } from "@/features/monorepos/section-page";
import { MonorepoPoliciesPanel } from "@/features/policies/MonorepoPoliciesPanel";
import { legacyTabHref } from "@/lib/routes";

interface Props {
  params: Promise<{ repo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return sectionMetadata((await params).repo, "visao");
}

export default async function MonorepoPage({ params, searchParams }: Props) {
  // Monorepo desconhecido responde 404 antes de qualquer streaming.
  const monorepo = await requireMonorepo((await params).repo);
  // Links antigos (`?aba=ambientes`, em PRs e na documentação) vão para a seção nova.
  const legacy = legacyTabHref(monorepo.name, await searchParams);
  if (legacy) redirect(legacy);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MonorepoFrame monorepo={monorepo} section="visao">
        {(data) => (
          <OverviewSection
            data={data}
            extra={
              <Suspense fallback={null}>
                <MonorepoPoliciesPanel monorepo={monorepo} />
              </Suspense>
            }
          />
        )}
      </MonorepoFrame>
    </Suspense>
  );
}
