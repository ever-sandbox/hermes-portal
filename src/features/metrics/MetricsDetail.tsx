import { ExternalLink, GitMerge, Rocket } from "lucide-react";
import { Sha } from "@/components/Code";
import { PageHeader } from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { StatusPill, Tag } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { Time } from "@/components/ui/Time";
import { loadMetrics } from "@/features/trunk/load";
import type { Metrics, MetricsChange, ProductionEvent } from "@/lib/data/metrics";
import type { Monorepo } from "@/lib/data/types";
import type { Tone } from "@/lib/labels";
import {
  decimal,
  duration,
  median,
  METRICS_GLOSSARY,
  p90,
  percent,
  perWeek,
  ruleLabel,
  UNKNOWN,
  wouldBlockLine,
} from "./derive";
import { MetricsGlossary } from "./MetricsGlossary";
import { MetricsProblem } from "./MetricsOverview";

function Stats({ metrics }: { metrics: Metrics }) {
  const { dora, trunk } = metrics;
  const failure = dora.taxa_falha;
  return (
    <StatGrid>
      <StatCard label="Lead time" footer={`p90 ${p90(dora.lead_time)}`}>
        <span title={METRICS_GLOSSARY.leadTime}>{median(dora.lead_time)}</span>
      </StatCard>
      <StatCard label="Entregas" footer={`${decimal(dora.deploys.entregas)} na janela`}>
        <span title={METRICS_GLOSSARY.deploys}>{perWeek(dora.deploys.por_semana)}</span>
      </StatCard>
      <StatCard
        label="Taxa de falha"
        footer={`${decimal(failure.correcoes)} correção(ões) em ${decimal(failure.entregas)} entregas`}
      >
        <span title={METRICS_GLOSSARY.failure}>{percent(failure.percentual)}</span>
      </StatCard>
      <StatCard label="MTTR" footer={`p90 ${p90(dora.mttr)}`}>
        <span title={METRICS_GLOSSARY.mttr}>{median(dora.mttr)}</span>
      </StatCard>
      <StatCard label="Tamanho do PR" footer={`p90 ${p90(trunk.pr_linhas)}`}>
        <span title={METRICS_GLOSSARY.prSize}>{median(trunk.pr_linhas)}</span>
      </StatCard>
      <StatCard label="Idade da branch" footer={`p90 ${p90(trunk.branch_idade)}`}>
        <span title={METRICS_GLOSSARY.branchAge}>{median(trunk.branch_idade)}</span>
      </StatCard>
      <StatCard label="Main verde" footer="do tempo">
        <span title={METRICS_GLOSSARY.mainGreen}>{percent(trunk.main_verde_percentual)}</span>
      </StatCard>
    </StatGrid>
  );
}

function Rules({ rules }: { rules: string[] }) {
  if (rules.length === 0) return <span className="subtle">nenhuma</span>;
  return (
    <span className="row-inline wrap">
      {rules.map((rule) => (
        <Tag key={rule} title={ruleLabel(rule)}>
          {rule}
        </Tag>
      ))}
    </span>
  );
}

function ChangeRow({ change, repo }: { change: MetricsChange; repo: string }) {
  return (
    <tr>
      <td>
        {change.pr !== null ? (
          <a href={`https://github.com/${repo}/pull/${change.pr}`} rel="noreferrer" target="_blank">
            <GitMerge size={14} aria-hidden /> #{change.pr}
            <span className="visually-hidden"> (abre o GitHub em nova aba)</span>
          </a>
        ) : (
          <Sha sha={change.commit} />
        )}
      </td>
      <td>{change.titulo}</td>
      <td>{change.merge ? <Time iso={change.merge} /> : UNKNOWN}</td>
      <td className="num">
        {change.producao ? (
          duration(change.lead_time_horas)
        ) : (
          <span className="subtle">ainda não</span>
        )}
      </td>
      <td className="num">{decimal(change.linhas)}</td>
      <td className="num">{decimal(change.branch_idade_dias)}</td>
      <td>
        {change.main_vermelha === null ? UNKNOWN : change.main_vermelha ? "vermelha" : "verde"}
      </td>
      <td>
        <Rules rules={change.teria_bloqueado} />
      </td>
    </tr>
  );
}

const EVENT_TONE: Record<string, Tone> = { entrega: "ok", rollback: "bad", hotfix: "warn" };

function EventRow({ event }: { event: ProductionEvent }) {
  return (
    <tr>
      <td>{event.em ? <Time iso={event.em} /> : UNKNOWN}</td>
      <td>
        <StatusPill tone={EVENT_TONE[event.tipo] ?? "neutral"}>{event.tipo}</StatusPill>
      </td>
      <td>{event.ambiente || UNKNOWN}</td>
      <td>
        <Sha sha={event.commit} />
      </td>
    </tr>
  );
}

function Changes({ metrics, repo }: { metrics: Metrics; repo: string }) {
  const head = [
    "PR",
    "Título",
    "Merge",
    "Lead time",
    "Linhas",
    "Idade da branch (dias)",
    "Main no merge",
    "Teria bloqueado",
  ];
  return (
    <Panel
      title="Mudanças"
      icon={<GitMerge size={16} aria-hidden />}
      hint={`PRs que entraram na main na janela. ${wouldBlockLine(metrics.trunk)}.`}
      flush
    >
      {metrics.mudancas.length === 0 ? (
        <p className="panel-body subtle">Nenhum PR entrou na main na janela.</p>
      ) : (
        <Table caption="Mudanças na janela" head={head}>
          {metrics.mudancas.map((change) => (
            <ChangeRow key={change.commit} change={change} repo={repo} />
          ))}
        </Table>
      )}
    </Panel>
  );
}

function Events({ events }: { events: ProductionEvent[] }) {
  return (
    <Panel
      title="Eventos em produção"
      icon={<Rocket size={16} aria-hidden />}
      hint="Entregas, rollbacks e hotfixes que mudaram produção na janela."
      flush
    >
      {events.length === 0 ? (
        <p className="panel-body subtle">Nada mudou em produção na janela.</p>
      ) : (
        <Table caption="Eventos em produção" head={["Quando", "Tipo", "Ambiente", "Commit"]}>
          {events.map((event, i) => (
            <EventRow key={`${event.commit}-${event.em}-${i}`} event={event} />
          ))}
        </Table>
      )}
    </Panel>
  );
}

/** `/metricas/<monorepo>`: números do monorepo, as mudanças e os eventos em produção. */
export async function MetricsDetail({ monorepo }: { monorepo: Monorepo }) {
  const state = await loadMetrics(monorepo.name);
  const run = state.kind === "ok" ? state.runUrl : null;
  return (
    <div className="stack">
      <PageHeader
        title={`Métricas · ${monorepo.name}`}
        actions={
          run && (
            <ButtonLink href={run} variant="ghost" rel="noreferrer">
              <ExternalLink size={16} aria-hidden /> Execução que calculou
            </ButtonLink>
          )
        }
      >
        <span className="mono">{monorepo.repo}</span>
        {state.kind === "ok" && (
          <span className="sep">
            {" "}
            últimos {decimal(state.metrics.janela.dias)} dias · produção:{" "}
            {state.metrics.producao.join(", ") || UNKNOWN} · atualizado{" "}
            <Time iso={state.metrics.gerado_em} />
          </span>
        )}
      </PageHeader>
      {state.kind === "ok" ? (
        <>
          <Stats metrics={state.metrics} />
          <Changes metrics={state.metrics} repo={monorepo.repo} />
          <Events events={state.metrics.producao_eventos} />
          <MetricsGlossary />
        </>
      ) : (
        <div className="panel panel-body">
          <MetricsProblem state={state} />
        </div>
      )}
    </div>
  );
}
