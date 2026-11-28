import Link from "next/link";
import { Badge } from "@/components/Badge";
import { Digest, Sha } from "@/components/Code";
import { EmptyState } from "@/components/EmptyState";
import { DEPLOYMENT_STATE_LABEL } from "@/lib/labels";
import { formatDateTime } from "@/lib/format";
import type { EnvironmentFlow, PendingPromotion, Stage } from "./derive";

function StageCard({ stage, product }: { stage: Stage; product: string }) {
  return (
    <article className="card">
      <h3>{stage.name}</h3>
      {!stage.sha ? (
        <EmptyState />
      ) : (
        <>
          <p className="row">
            commit <Sha sha={stage.sha} />
            {stage.deployment && (
              <Badge tone="ok">{DEPLOYMENT_STATE_LABEL[stage.deployment.state]}</Badge>
            )}
          </p>
          {stage.deployment && (
            <p className="muted">
              {formatDateTime(stage.deployment.createdAt)} · ref {stage.deployment.ref}
            </p>
          )}
          {stage.artifacts.length === 0 ? (
            <EmptyState>sem relatório de build para este commit</EmptyState>
          ) : (
            <ul className="plain">
              {stage.artifacts.map((artifact) => (
                <li key={artifact.target}>
                  <strong>{artifact.target}</strong> <Digest digest={artifact.digest} />
                </li>
              ))}
            </ul>
          )}
          {stage.run && (
            <p className="muted">
              <Link href={`/${product}/runs/${stage.run.id}`}>execução {stage.run.id}</Link>
            </p>
          )}
        </>
      )}
    </article>
  );
}

function PendingList({ pending }: { pending: PendingPromotion[] }) {
  if (pending.length === 0) {
    return <EmptyState>Nenhuma promoção pendente: os ambientes estão alinhados.</EmptyState>;
  }
  return (
    <ul className="plain">
      {pending.map((item) => (
        <li key={`${item.from}-${item.to}`} className="row">
          <Badge tone="warn">pendente</Badge>
          <span>
            {item.from} → {item.to}: commit <Sha sha={item.sha} />
            {item.artifacts.length > 0 && ` (${item.artifacts.length} imagem(ns))`}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function EnvironmentFlowView({ flow, product }: { flow: EnvironmentFlow; product: string }) {
  const stages = flow.candidate ? [flow.candidate, ...flow.environments] : flow.environments;
  return (
    <>
      <div className="flow">
        {stages.map((stage) => (
          <StageCard key={stage.name} stage={stage} product={product} />
        ))}
      </div>
      <h3>Promoções pendentes</h3>
      <PendingList pending={flow.pending} />
    </>
  );
}
