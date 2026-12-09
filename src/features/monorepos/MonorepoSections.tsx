import { Network } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { gateAnchor } from "@/features/pull-requests/GateTable";
import { listPullRequests } from "@/features/pull-requests/explain";
import { PullRequestList } from "@/features/pull-requests/PullRequestList";
import { CandidateTable } from "@/features/releases/CandidateTable";
import { RunList } from "@/features/runs/RunList";
import { ResourceTree } from "@/features/tree/ResourceTree";
import { EVENT_LABEL } from "@/lib/labels";
import { runHref, targetHref } from "@/lib/routes";
import type { MonorepoData } from "./load";
import { SummaryCards } from "./SummaryCards";

/** Conteúdo das seções simples do monorepo (as outras têm componente próprio). */

function TreePanel({ data }: { data: MonorepoData }) {
  const latest = data.summary.latest;
  const name = data.monorepo.name;
  if (!latest) {
    return (
      <Panel title="Árvore do plano">
        <EmptyState icon={Network} title="Sem execuções">
          A árvore aparece quando o Hermes publicar o primeiro relatório deste monorepo.
        </EmptyState>
      </Panel>
    );
  }
  return (
    <Panel
      title="Árvore do plano"
      flush
      hint={`Execução ${latest.id} · ${EVENT_LABEL[latest.report.run.event]} · etapas em colunas; clique num target para o detalhe`}
    >
      <ResourceTree
        report={latest.report}
        nodeHref={(target) =>
          target
            ? targetHref(name, target)
            : `${runHref(name, latest.id)}?aba=gates#${gateAnchor(null)}`
        }
      />
    </Panel>
  );
}

/**
 * Visão geral: cartões de resumo, a árvore do último plano e, para admins com a flag de
 * políticas, o painel de políticas (`extra`).
 */
export function OverviewSection({ data, extra }: { data: MonorepoData; extra?: ReactNode }) {
  return (
    <div className="stack">
      <SummaryCards summary={data.summary} pullRequests={listPullRequests(data.runs)} />
      <TreePanel data={data} />
      {extra}
    </div>
  );
}

export function CandidatesSection({ data }: { data: MonorepoData }) {
  const name = data.monorepo.name;
  return (
    <Panel
      title="Candidatas"
      hint="Conjunto congelado para produção (infra/releases/candidata-N.yaml), aceite (UAT) e PR de produção."
      flush
    >
      <CandidateTable rows={data.delivery.candidates.map((c) => ({ ...c, monorepo: name }))} />
    </Panel>
  );
}

export function PullRequestsSection({ data }: { data: MonorepoData }) {
  return (
    <Panel title="Pull requests" flush>
      <PullRequestList pullRequests={listPullRequests(data.runs)} monorepo={data.monorepo.name} />
    </Panel>
  );
}

export function RunsSection({ data }: { data: MonorepoData }) {
  return (
    <Panel title="Execuções" hint="Relatórios do Hermes, da mais recente para a mais antiga." flush>
      <RunList runs={data.runs} />
    </Panel>
  );
}
