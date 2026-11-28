import { GitPullRequest } from "lucide-react";
import { Fragment } from "react";
import { CandidateStatePill } from "@/features/releases/CandidateTable";
import { CANDIDATE_STATE_TONE, type CandidateView } from "@/features/releases/candidates";
import Link from "next/link";
import { StatusPill } from "@/components/ui/StatusPill";
import { SYNC_LABEL, SYNC_TONE, type EnvironmentSync } from "@/features/monorepos/health";
import type { DeliveryEnvironment } from "./derive";
import { EnvironmentFlags, MergeInfo, PrLink } from "./refs";

function EnvironmentCard({
  env,
  sync,
  href,
  selected,
}: {
  env: DeliveryEnvironment;
  sync: EnvironmentSync | undefined;
  href: string;
  selected: boolean;
}) {
  const tone = sync ? SYNC_TONE[sync.sync] : "neutral";
  const withImage = env.cells.filter((cell) => cell.digest).length;
  const name = env.config.name;
  return (
    <article
      className={`env-card tone-${env.config.frozen ? "bad" : tone}${selected ? " is-selected" : ""}`}
      aria-labelledby={`amb-${name}`}
    >
      <div className="row-between">
        <h3 className="env-name" id={`amb-${name}`}>
          <Link href={href} aria-current={selected ? "true" : undefined}>
            {name}
          </Link>
        </h3>
        {sync && <StatusPill tone={tone}>{SYNC_LABEL[sync.sync]}</StatusPill>}
      </div>
      <EnvironmentFlags env={env.config} />
      <dl className="meta">
        <dt>Imagens</dt>
        <dd>
          {withImage} de {env.cells.length} target(s)
        </dd>
        <dt>Última promoção</dt>
        <dd>
          {env.lastPromotion ? (
            <span className="stack-xs">
              <PrLink pr={env.lastPromotion} />
              <MergeInfo pr={env.lastPromotion} />
            </span>
          ) : (
            <span className="muted">nenhuma mergeada</span>
          )}
        </dd>
        {env.lastRollback && (
          <>
            <dt>Último rollback</dt>
            <dd className="stack-xs">
              <PrLink pr={env.lastRollback} />
              <MergeInfo pr={env.lastRollback} />
            </dd>
          </>
        )}
      </dl>
      {env.pending.length > 0 && (
        <ul className="stack-xs plain" aria-label={`PRs abertos para ${name}`}>
          {env.pending.map((pr) => (
            <li key={pr.number} className="row-inline">
              <StatusPill tone="warn" icon={GitPullRequest}>
                pendente
              </StatusPill>
              <PrLink pr={pr} />
            </li>
          ))}
        </ul>
      )}
      {!env.declared && <p className="subtle">Ambiente inferido (sem hermes.yml).</p>}
    </article>
  );
}

/** Passo "candidata/aceite" (UAT) entre o ambiente anterior e a produção (ADR 0012). */
function CandidateStep({ env, candidates }: { env: string; candidates: CandidateView[] }) {
  const latest = candidates.find((c) => c.to === env) ?? null;
  const tone = latest ? CANDIDATE_STATE_TONE[latest.state] : "neutral";
  return (
    <article className={`env-card env-step tone-${tone}`} aria-labelledby={`passo-${env}`}>
      <div className="row-between">
        <h3 className="env-name" id={`passo-${env}`}>
          candidata → {env}
        </h3>
        {latest && <CandidateStatePill state={latest.state} />}
      </div>
      {latest ? (
        <dl className="meta">
          <dt>Candidata</dt>
          <dd className="row-inline">
            {latest.number}
            {latest.pr && <PrLink pr={latest.pr} />}
          </dd>
          <dt>Aceite</dt>
          <dd>
            {latest.acceptedBy.length > 0 ? (
              latest.acceptedBy.join(", ")
            ) : (
              <span className="muted">ninguém ainda</span>
            )}
          </dd>
          {latest.prodPr && (
            <>
              <dt>PR de {env}</dt>
              <dd>
                <PrLink pr={latest.prodPr} />
              </dd>
            </>
          )}
        </dl>
      ) : (
        <p className="subtle">Nenhuma candidata ainda: aparece depois da promoção anterior.</p>
      )}
    </article>
  );
}

/** Um cartão por ambiente, na ordem da cadeia de promoção (estilo Argo CD). */
export function EnvironmentColumns({
  environments,
  sync,
  hrefFor,
  selected,
  candidates = [],
}: {
  candidates?: CandidateView[];
  environments: DeliveryEnvironment[];
  sync: EnvironmentSync[];
  hrefFor: (env: string) => string;
  selected: string | null;
}) {
  return (
    <div className="env-flow" role="list" aria-label="Ambientes na ordem de promoção">
      {environments.map((env) => (
        <Fragment key={env.config.name}>
          {env.config.production && env.config.promotesFrom && (
            <div role="listitem">
              <CandidateStep env={env.config.name} candidates={candidates} />
            </div>
          )}
          <div role="listitem">
            <EnvironmentCard
              env={env}
              sync={sync.find((s) => s.name === env.config.name)}
              href={hrefFor(env.config.name)}
              selected={selected === env.config.name}
            />
          </div>
        </Fragment>
      ))}
    </div>
  );
}
