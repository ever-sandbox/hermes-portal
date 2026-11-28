import { ArrowRight, GitBranch } from "lucide-react";
import Link from "next/link";
import { Digest, Sha } from "@/components/Code";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Time } from "@/components/ui/Time";
import { SYNC_LABEL, SYNC_TONE, type EnvironmentSync } from "@/features/monorepos/health";
import { DEPLOYMENT_STATE_LABEL } from "@/lib/labels";
import type { EnvironmentFlow, PendingPromotion, Stage } from "./derive";
import { runHref } from "@/lib/routes";

function StageCard({
  stage,
  monorepo,
  sync,
}: {
  stage: Stage;
  monorepo: string;
  sync: EnvironmentSync | null;
}) {
  const tone = sync ? SYNC_TONE[sync.sync] : "ok";
  return (
    <article className={`env-card tone-${tone}`} aria-label={`Ambiente ${stage.name}`}>
      <div className="row-between">
        <h3 className="env-name">{stage.name}</h3>
        <StatusPill tone={tone}>{sync ? SYNC_LABEL[sync.sync] : "candidata"}</StatusPill>
      </div>
      {!stage.sha ? (
        <EmptyState compact>Nenhuma implantação registrada.</EmptyState>
      ) : (
        <>
          <dl className="meta">
            <dt>Commit</dt>
            <dd>
              <Sha sha={stage.sha} />
            </dd>
            {stage.deployment && (
              <>
                <dt>Implantado</dt>
                <dd>
                  <Time iso={stage.deployment.createdAt} /> ·{" "}
                  {DEPLOYMENT_STATE_LABEL[stage.deployment.state]}
                </dd>
                <dt>Ref</dt>
                <dd className="mono truncate">{stage.deployment.ref}</dd>
              </>
            )}
          </dl>
          {stage.artifacts.length === 0 ? (
            <p className="subtle">Sem relatório de build para este commit.</p>
          ) : (
            <ul className="digest-list" aria-label="Imagens">
              {stage.artifacts.map((artifact) => (
                <li key={artifact.target}>
                  <span className="truncate">{artifact.target}</span>
                  <Digest digest={artifact.digest} />
                </li>
              ))}
            </ul>
          )}
          {stage.run && (
            <Link href={runHref(monorepo, stage.run.id)} className="subtle">
              execução {stage.run.id}
            </Link>
          )}
        </>
      )}
    </article>
  );
}

function PendingList({ pending }: { pending: PendingPromotion[] }) {
  if (pending.length === 0) {
    return (
      <EmptyState compact>Nenhuma promoção pendente: os ambientes estão alinhados.</EmptyState>
    );
  }
  return (
    <ul className="item-list">
      {pending.map((item) => (
        <li key={`${item.from}-${item.to}`} className="row">
          <StatusPill tone="warn" icon={GitBranch}>
            pendente
          </StatusPill>
          <strong>{item.from}</strong>
          <ArrowRight size={14} aria-label="para" />
          <strong>{item.to}</strong>
          <span className="muted">commit</span> <Sha sha={item.sha} />
          {item.artifacts.length > 0 && (
            <span className="subtle">({item.artifacts.length} imagem(ns))</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function EnvironmentFlowView({
  flow,
  monorepo,
  sync,
}: {
  flow: EnvironmentFlow;
  monorepo: string;
  sync: EnvironmentSync[];
}) {
  const syncFor = (name: string) => sync.find((s) => s.name === name) ?? null;
  return (
    <div className="stack">
      <div className="env-flow">
        {flow.candidate && <StageCard stage={flow.candidate} monorepo={monorepo} sync={null} />}
        {flow.environments.map((stage) => (
          <StageCard
            key={stage.name}
            stage={stage}
            monorepo={monorepo}
            sync={syncFor(stage.name)}
          />
        ))}
      </div>
      <div>
        <h3 className="wave-title">Promoções pendentes</h3>
        <PendingList pending={flow.pending} />
      </div>
    </div>
  );
}
