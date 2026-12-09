import { BookOpen, ExternalLink, Network, Rocket } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { gateAnchor } from "@/features/pull-requests/GateTable";
import { listPullRequests } from "@/features/pull-requests/explain";
import { PullRequestList } from "@/features/pull-requests/PullRequestList";
import { CandidateTable } from "@/features/releases/CandidateTable";
import { RunList } from "@/features/runs/RunList";
import { ResourceTree } from "@/features/tree/ResourceTree";
import { EVENT_LABEL } from "@/lib/labels";
import { docsLink } from "@/lib/rules";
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
      hint={`Execução ${latest.id} · ${EVENT_LABEL[latest.report.run.event]} · ondas em colunas; clique num target para o detalhe`}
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
 * Repositório adotado (ou criado pelo portal) que ainda não teve execução: um estado vazio só,
 * com o próximo passo, no lugar de cartões "Sem execuções"/"nenhuma" e da árvore vazia (UX-P1-07).
 */
export function NoRunsYet({ repo }: { repo: string }) {
  const adopt = docsLink("guias/adotar-repositorio/");
  return (
    <Panel title="Primeira execução">
      <EmptyState
        icon={Rocket}
        title="Ainda não rodou o Hermes aqui"
        action={
          <div className="row-inline wrap">
            {adopt && (
              <ButtonLink href={adopt} rel="noreferrer">
                <BookOpen size={16} aria-hidden /> Como adotar
              </ButtonLink>
            )}
            <ButtonLink href={`https://github.com/${repo}`} variant="ghost" rel="noreferrer">
              <ExternalLink size={16} aria-hidden /> Abrir no GitHub
            </ButtonLink>
          </div>
        }
      >
        Abra um PR (qualquer mudança) para a primeira execução; o relatório aparece aqui quando o
        Hermes CI terminar. Se o repositório foi criado pelo portal, a primeira execução sai no
        primeiro PR. Nada rodou num PR? Confira se <code>.github/workflows/hermes.yml</code> existe.
      </EmptyState>
    </Panel>
  );
}

/**
 * Visão geral: cartões de resumo, a árvore do último plano e, para admins com a flag de
 * políticas, o painel de políticas (`extra`). Sem nenhuma execução, só o próximo passo.
 */
export function OverviewSection({ data, extra }: { data: MonorepoData; extra?: ReactNode }) {
  if (data.runs.length === 0) {
    return (
      <div className="stack">
        <NoRunsYet repo={data.monorepo.repo} />
        {extra}
      </div>
    );
  }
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
