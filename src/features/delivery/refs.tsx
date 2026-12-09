import {
  BadgeCheck,
  ExternalLink,
  GitMerge,
  GitPullRequest,
  Snowflake,
  Undo2,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { Sha } from "@/components/Code";
import { StatusPill, Tag } from "@/components/ui/StatusPill";
import { Time } from "@/components/ui/Time";
import { runIdFromUrl } from "@/lib/data/releases";
import type { EnvironmentConfig, PromotionPullRequest } from "@/lib/data/types";
import { runHref } from "@/lib/routes";
import type { DeliveryCell } from "./derive";

const PR_STATE_LABEL: Record<PromotionPullRequest["state"], string> = {
  open: "aberto",
  merged: "mergeado",
  closed: "fechado",
};

/** Link para o PR no GitHub (abre fora do portal). */
export function PrLink({ pr }: { pr: PromotionPullRequest }) {
  const Icon = pr.state === "merged" ? GitMerge : GitPullRequest;
  return (
    <a href={pr.url} rel="noreferrer" target="_blank" className="row-inline">
      <Icon size={14} aria-hidden />
      PR #{pr.number}
      <span className="visually-hidden">
        {" "}
        ({PR_STATE_LABEL[pr.state]}, abre o GitHub em nova aba)
      </span>
      <ExternalLink size={12} aria-hidden />
    </a>
  );
}

/** "mergeado por X em <data>, aprovado por Y (revisão)". */
export function MergeInfo({ pr }: { pr: PromotionPullRequest }) {
  if (pr.state !== "merged") return <span className="subtle">{PR_STATE_LABEL[pr.state]}</span>;
  const approvals = pr.approvals.map((a) =>
    a.via === "label" ? `${a.user} (etiqueta, modo dev)` : `${a.user} (revisão)`,
  );
  return (
    <span className="subtle">
      {pr.mergedBy ? (
        <>
          merge por <strong>{pr.mergedBy}</strong>
        </>
      ) : (
        "mergeado"
      )}
      {pr.mergedAt && (
        <>
          {" "}
          · <Time iso={pr.mergedAt} />
        </>
      )}
      {approvals.length > 0 && <> · aprovado por {approvals.join(", ")}</>}
    </span>
  );
}

function RunLink({ cell, monorepo }: { cell: DeliveryCell; monorepo: string }) {
  if (cell.build) {
    return (
      <Link href={runHref(monorepo, cell.build.id)} className="num">
        execução {cell.build.id}
      </Link>
    );
  }
  const runId = runIdFromUrl(cell.origin?.runUrl ?? null);
  if (cell.origin?.runUrl && runId) {
    return (
      <a href={cell.origin.runUrl} rel="noreferrer" target="_blank" className="num">
        execução {runId}
        <span className="visually-hidden"> (relatório fora da janela lida; abre o GitHub)</span>
      </a>
    );
  }
  return (
    <span className="subtle" title="relatório expirado ou fora da janela lida">
      execução não encontrada
    </span>
  );
}

/** Execução e commit que publicaram o digest (origem do overlay ou relatórios). */
export function BuildRef({ cell, monorepo }: { cell: DeliveryCell; monorepo: string }) {
  if (!cell.digest) return <span className="muted">sem imagem</span>;
  return (
    <span className="row-inline">
      <RunLink cell={cell} monorepo={monorepo} />
      {cell.buildSha && (
        <>
          <span className="subtle">commit</span> <Sha sha={cell.buildSha} />
        </>
      )}
      {cell.origin && (
        <span className="subtle" title="lido do registro de origem no repositório de implantação">
          (origem)
        </span>
      )}
    </span>
  );
}

/** "candidata N (PR #43) aceita por …": o aceite que levou o digest à produção. */
export function CandidateRef({ cell }: { cell: DeliveryCell }) {
  const candidate = cell.candidate;
  if (!candidate) return null;
  return (
    <span className="row-inline subtle">
      <BadgeCheck size={14} aria-hidden /> candidata {candidate.number}
      {candidate.pr && <PrLink pr={candidate.pr} />}
      {candidate.acceptedBy.length > 0 && <>aceita por {candidate.acceptedBy.join(", ")}</>}
    </span>
  );
}

/** Como o digest chegou ao ambiente: PR de promoção/rollback ou commit direto. */
export function OriginRef({ cell }: { cell: DeliveryCell }) {
  if (cell.pullRequest) {
    return (
      <span className="stack-xs">
        <span className="row-inline">
          {cell.rollback && (
            <StatusPill tone="warn" icon={Undo2}>
              rollback
            </StatusPill>
          )}
          <PrLink pr={cell.pullRequest} />
        </span>
        <MergeInfo pr={cell.pullRequest} />
        <CandidateRef cell={cell} />
      </span>
    );
  }
  if (cell.change) {
    return (
      <span className="stack-xs">
        <span className="row-inline">
          {cell.rollback && (
            <StatusPill tone="warn" icon={Undo2}>
              rollback
            </StatusPill>
          )}
          <span className="subtle">commit</span> <Sha sha={cell.change.sha} />
        </span>
        <span className="subtle truncate">{cell.change.message}</span>
      </span>
    );
  }
  return <span className="muted">—</span>;
}

/** Selos do ambiente: produção, automático, smoke e congelado. */
export function EnvironmentFlags({ env }: { env: EnvironmentConfig }) {
  return (
    <span className="row-inline wrap">
      {env.production && <Tag title="exige candidata e aprovação">produção</Tag>}
      {env.automatic && <Tag title="PR de promoção com auto-merge">automático</Tag>}
      <Tag title={env.smoke ? "smoke roda depois de cada promoção" : "sem smoke"}>
        <Zap size={12} aria-hidden /> smoke {env.smoke ? "ligado" : "desligado"}
      </Tag>
      {env.frozen && (
        <StatusPill tone="bad" icon={Snowflake}>
          congelado
        </StatusPill>
      )}
    </span>
  );
}

/** Smoke do target no ambiente: resultado gravado (v0.12+) ou só se está ligado. */
export function SmokeRef({ cell }: { cell: DeliveryCell }) {
  const result = cell.smokeResult;
  if (result) {
    return (
      <span title={result.detail}>
        <StatusPill tone={result.ok ? "ok" : "bad"} icon={Zap}>
          {result.ok ? "passou" : "falhou"}
        </StatusPill>
        <span className="visually-hidden">: {result.detail}</span>
      </span>
    );
  }
  return (
    <Tag title={cell.smoke ? "smoke ligado; ainda sem resultado gravado" : "smoke desligado aqui"}>
      {cell.smoke ? "sem resultado" : "desligado"}
    </Tag>
  );
}
