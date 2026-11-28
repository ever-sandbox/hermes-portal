import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, StatusBadge } from "@/components/Badge";
import { Digest, Sha } from "@/components/Code";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { requireProduct } from "@/features/products/require-product";
import { collectFixes } from "@/features/pull-requests/explain";
import { FixList } from "@/features/pull-requests/FixList";
import { GateTable } from "@/features/pull-requests/GateTable";
import { TargetList } from "@/features/pull-requests/TargetList";
import { RunTimelineView } from "@/features/runs/RunTimelineView";
import { buildTimeline } from "@/features/runs/timeline";
import { getReportSource } from "@/lib/data";
import { EVENT_LABEL } from "@/lib/labels";
import { formatDateTime, formatDuration } from "@/lib/format";

interface Props {
  params: Promise<{ produto: string; id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { produto, id } = await params;
  return { title: `Execução ${id} · ${decodeURIComponent(produto)}` };
}

export default async function RunPage({ params }: Props) {
  const { produto, id } = await params;
  const product = await requireProduct(produto);
  const run = await getReportSource().getRun(product.name, decodeURIComponent(id));
  if (!run) notFound();
  const { report } = run;
  const timeline = buildTimeline(report);
  return (
    <>
      <PageHeader
        title={`Execução ${run.id}`}
        crumbs={[
          { href: "/", label: "Produtos" },
          { href: `/${product.name}`, label: product.name },
        ]}
      >
        <span className="row">
          <StatusBadge status={report.verdict} />
          {EVENT_LABEL[report.run.event]}
          {run.prNumber !== null && (
            <Link href={`/${product.name}/pr/${run.prNumber}`}>PR #{run.prNumber}</Link>
          )}
          · commit <Sha sha={report.run.sha} /> · {formatDateTime(report.run.started_at)} · duração{" "}
          {formatDuration(timeline.durationMs)} · engine {report.engine.version}
          {report.run.url && <a href={report.run.url}>ver no GitHub</a>}
        </span>
      </PageHeader>
      <Section
        title="Linha do tempo"
        hint="Waves em ordem; cada alvo mostra se o resultado veio do cache ou foi executado agora."
      >
        <p className="row">
          <Badge tone="ok">{timeline.cache.reused} reaproveitado(s)</Badge>
          <Badge tone="neutral">{timeline.cache.executed} executado(s)</Badge>
          {timeline.cache.unknown > 0 && (
            <Badge tone="neutral">{timeline.cache.unknown} sem informação</Badge>
          )}
        </p>
        <RunTimelineView timeline={timeline} />
      </Section>
      <Section title="Como corrigir">
        <FixList items={collectFixes(report)} />
      </Section>
      <Section title="Gates do repositório">
        <GateTable gates={timeline.repoGates} />
      </Section>
      <Section title="Fora do plano">
        <TargetList targets={timeline.notSelected} empty="Todos os alvos entraram no plano." />
      </Section>
      <Section title="Imagens publicadas">
        {(report.artifacts ?? []).length === 0 ? (
          <EmptyState>Nenhuma imagem publicada nesta execução.</EmptyState>
        ) : (
          <ul className="plain">
            {(report.artifacts ?? []).map((artifact) => (
              <li key={artifact.target}>
                <strong>{artifact.target}</strong> <code className="mono">{artifact.image}</code>{" "}
                <Digest digest={artifact.digest} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
