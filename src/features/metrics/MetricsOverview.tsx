import { Gauge } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { Table } from "@/components/ui/Table";
import { Time } from "@/components/ui/Time";
import { loadMetrics } from "@/features/trunk/load";
import { viewerSource } from "@/lib/data";
import type { Metrics, MetricsState } from "@/lib/data/metrics";
import type { Monorepo } from "@/lib/data/types";
import { metricsHref } from "@/lib/routes";
import { median, percent, perWeek, wouldBlockLine } from "./derive";
import { MetricsGlossary } from "./MetricsGlossary";

const HEAD = [
  "Monorepo",
  "Lead time",
  "Entregas",
  "Taxa de falha",
  "MTTR",
  "Tamanho do PR",
  "Idade da branch",
  "Main verde",
  "Bloqueariam",
];

/** Sem métricas: engine antigo (sem artefato) ou artefato fora do contrato. */
export function MetricsProblem({ state }: { state: Exclude<MetricsState, { kind: "ok" }> }) {
  return state.kind === "missing" ? (
    <span className="subtle">
      Sem métricas ainda: atualize <code>engine.ref</code> no <code>hermes.yml</code> para
      hermes/v0.41.0 ou mais nova e as métricas aparecem depois da próxima execução na main.
    </span>
  ) : (
    <span className="subtle">Métricas ilegíveis: {state.reason}</span>
  );
}

function Numbers({ metrics }: { metrics: Metrics }) {
  const { dora, trunk } = metrics;
  return (
    <>
      <td className="num">{median(dora.lead_time)}</td>
      <td className="num">{perWeek(dora.deploys.por_semana)}</td>
      <td className="num">{percent(dora.taxa_falha.percentual)}</td>
      <td className="num">{median(dora.mttr)}</td>
      <td className="num">{median(trunk.pr_linhas)}</td>
      <td className="num">{median(trunk.branch_idade)}</td>
      <td className="num">{percent(trunk.main_verde_percentual)}</td>
      <td className="num">{wouldBlockLine(trunk)}</td>
    </>
  );
}

function Row({ monorepo, state }: { monorepo: Monorepo; state: MetricsState }) {
  return (
    <tr>
      <th scope="row">
        <Link href={metricsHref(monorepo.name)}>{monorepo.name}</Link>
        {state.kind === "ok" && (
          <p className="subtle">
            atualizado <Time iso={state.metrics.gerado_em} />
          </p>
        )}
      </th>
      {state.kind === "ok" ? (
        <Numbers metrics={state.metrics} />
      ) : (
        <td colSpan={HEAD.length - 1}>
          <MetricsProblem state={state} />
        </td>
      )}
    </tr>
  );
}

/** `/metricas`: os números DORA e trunk-based de cada monorepo, lado a lado. */
export async function MetricsOverview() {
  const monorepos = await (await viewerSource()).listMonorepos();
  const states = await Promise.all(monorepos.map((m) => loadMetrics(m.name)));
  return (
    <div className="stack">
      <PageHeader title="Métricas de entrega">
        DORA (quão rápido e seguro a mudança chega a produção) e trunk-based (branch curta, PR
        pequeno, main verde), por monorepo, nos últimos 30 dias. Valores são medianas.
      </PageHeader>
      <Panel title="Por monorepo" icon={<Gauge size={16} aria-hidden />} flush>
        {monorepos.length === 0 ? (
          <EmptyState title="Nenhum monorepo que você possa ler" />
        ) : (
          <Table caption="Métricas por monorepo" head={HEAD}>
            {monorepos.map((m, i) => (
              <Row key={m.name} monorepo={m} state={states[i] ?? { kind: "missing" }} />
            ))}
          </Table>
        )}
      </Panel>
      <MetricsGlossary />
    </div>
  );
}
