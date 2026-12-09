import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { TargetPageBody } from "@/features/targets/TargetPageBody";
import { viewerSource } from "@/lib/data";

interface Props {
  params: Promise<{ repo: string; target: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { repo, target } = await params;
  return { title: `${decodeURIComponent(target)} · ${decodeURIComponent(repo)}` };
}

/**
 * Confere o target (algum plano o cita) antes do Suspense: target inexistente responde 404, e
 * não 200 com a página de erro. O resto (monorepo inteiro) carrega com esqueleto.
 */
export default async function TargetPage({ params, searchParams }: Props) {
  const { repo, target: rawTarget } = await params;
  const monorepo = await requireMonorepo(repo);
  const targetId = decodeURIComponent(rawTarget);
  const runs = await (await viewerSource()).listRuns(monorepo.name);
  if (!runs.some((run) => run.report.plan.targets.some((t) => t.id === targetId))) notFound();
  const query = await searchParams;
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TargetPageBody monorepo={monorepo} targetId={targetId} query={query} />
    </Suspense>
  );
}
