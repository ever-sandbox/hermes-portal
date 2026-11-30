import { GitPullRequestArrow } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Time } from "@/components/ui/Time";
import type { CandidateView } from "@/features/releases/candidates";
import type { EnvironmentConfig, PromotionPullRequest } from "@/lib/data/types";
import type { Tone } from "@/lib/labels";
import { environmentsHref } from "@/lib/routes";
import { PrLink } from "./refs";
import { isReady, pendingRequirements, type Requirement } from "./requirements";

export interface PendingItem {
  monorepo: string;
  pr: PromotionPullRequest;
  env: EnvironmentConfig | null;
}

export const KIND_LABEL: Record<PromotionPullRequest["kind"], string> = {
  promotion: "promoção",
  rollback: "rollback",
  candidate: "candidata",
};

/** Resumo do que falta para o PR entrar: pronto, bloqueado ou aguardando. */
export function pendingVerdict(requirements: Requirement[]): { tone: Tone; label: string } {
  if (isReady(requirements)) return { tone: "ok", label: "pronto para entrar" };
  if (requirements.some((r) => r.tone === "bad")) return { tone: "bad", label: "bloqueado" };
  return { tone: "warn", label: "aguardando" };
}

function Checklist({ requirements }: { requirements: Requirement[] }) {
  return (
    <ul className="checklist" aria-label="O que falta">
      {requirements.map((r) => (
        <li key={r.id}>
          <StatusPill tone={r.tone}>{r.label}</StatusPill>
          <span className="subtle">{r.detail}</span>
        </li>
      ))}
    </ul>
  );
}

function PendingCard({
  item,
  devMode,
  showMonorepo,
}: {
  item: PendingItem;
  devMode: boolean;
  showMonorepo: boolean;
}) {
  const { pr, env, monorepo } = item;
  const requirements = pendingRequirements(pr, env, devMode);
  const { tone, label } = pendingVerdict(requirements);
  return (
    <li className={`pending-card tone-${tone}`}>
      <div className="row-between">
        <span className="row-inline">
          {showMonorepo && (
            <Link href={environmentsHref(monorepo)}>
              <strong>{monorepo}</strong>
            </Link>
          )}
          <span>
            {KIND_LABEL[pr.kind]}
            {pr.candidate !== null && ` ${pr.candidate}`} para{" "}
            <strong>{pr.environment ?? "?"}</strong>
          </span>
          <PrLink pr={pr} />
          {pr.sha7 && <span className="subtle mono">{pr.sha7}</span>}
        </span>
        <StatusPill tone={tone}>{label}</StatusPill>
      </div>
      <p className="subtle">
        aberto <Time iso={pr.createdAt} />
        {pr.author && <> por {pr.author}</>}
        {pr.targets.length > 0 && <> · leva {pr.targets.join(", ")}</>}
      </p>
      <Checklist requirements={requirements} />
    </li>
  );
}

/** PRs de promoção/rollback abertos e o que falta para cada um entrar. */
export function PendingPromotions({
  items,
  devMode,
  showMonorepo = false,
}: {
  items: PendingItem[];
  devMode: boolean;
  showMonorepo?: boolean;
}) {
  if (items.length === 0) {
    return (
      <EmptyState compact icon={GitPullRequestArrow}>
        Nenhum PR de promoção aberto: nada esperando para entrar.
      </EmptyState>
    );
  }
  return (
    <ul className="pending-list">
      {items.map((item) => (
        <PendingCard
          key={`${item.monorepo}#${item.pr.number}`}
          item={item}
          devMode={devMode}
          showMonorepo={showMonorepo}
        />
      ))}
    </ul>
  );
}

/** Itens pendentes de um monorepo, com o ambiente do `hermes.yml` de cada PR. */
export function pendingItems(
  monorepo: string,
  pending: PromotionPullRequest[],
  environments: EnvironmentConfig[],
  candidates: CandidateView[] = [],
): PendingItem[] {
  return pending.map((pr) => {
    // O PR de candidata só adiciona o manifesto: os targets vêm dele.
    const manifest = candidates.find((c) => c.pr?.number === pr.number);
    const targets = manifest ? manifest.targets.map((t) => t.target) : pr.targets;
    return {
      monorepo,
      pr: { ...pr, targets },
      env: environments.find((e) => e.name === pr.environment) ?? null,
    };
  });
}
