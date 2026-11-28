import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/Badge";
import { Sha } from "@/components/Code";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { requireProduct } from "@/features/products/require-product";
import { collectFixes, runsForPullRequest, splitTargets } from "@/features/pull-requests/explain";
import { FixList } from "@/features/pull-requests/FixList";
import { GateTable } from "@/features/pull-requests/GateTable";
import { TargetList } from "@/features/pull-requests/TargetList";
import { WaveList } from "@/features/pull-requests/WaveList";
import { RunList } from "@/features/runs/RunList";
import { getReportSource } from "@/lib/data";
import { formatDateTime } from "@/lib/format";

interface Props {
  params: Promise<{ produto: string; n: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { produto, n } = await params;
  return { title: `PR #${n} · ${decodeURIComponent(produto)}` };
}

export default async function PullRequestPage({ params }: Props) {
  const { produto, n } = await params;
  const product = await requireProduct(produto);
  const prNumber = Number(n);
  if (!Number.isInteger(prNumber) || prNumber <= 0) notFound();
  const runs = runsForPullRequest(await getReportSource().listRuns(product.name), prNumber);
  const latest = runs[0];
  if (!latest) notFound();
  const { report } = latest;
  const { selected, skipped } = splitTargets(report);
  return (
    <>
      <PageHeader
        title={`PR #${prNumber}`}
        crumbs={[
          { href: "/", label: "Produtos" },
          { href: `/${product.name}`, label: product.name },
        ]}
      >
        <span className="row">
          <StatusBadge status={report.verdict} />
          {latest.branch ?? "branch desconhecida"} · commit <Sha sha={report.run.sha} /> ·{" "}
          {formatDateTime(report.run.started_at)} ·{" "}
          <Link href={`/${product.name}/runs/${latest.id}`}>execução {latest.id}</Link>
        </span>
      </PageHeader>
      <Section title="Como corrigir" hint="Achados da execução mais recente deste PR.">
        <FixList items={collectFixes(report)} />
      </Section>
      <Section title="Alvos selecionados e por quê">
        <TargetList targets={selected} empty="Nenhum alvo selecionado." />
      </Section>
      <Section title="Alvos fora do plano">
        <TargetList targets={skipped} empty="Todos os alvos entraram no plano." />
      </Section>
      <Section
        title="Waves"
        hint="Ordem de execução por dependência; alvos da mesma wave rodam juntos."
      >
        <WaveList waves={report.plan.waves} />
      </Section>
      <Section title="Gates">
        <GateTable gates={report.gates} />
      </Section>
      <Section title="Execuções deste PR">
        <RunList runs={runs} product={product.name} />
      </Section>
    </>
  );
}
