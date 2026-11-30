import { BadgeCheck, GitPullRequestArrow } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  KIND_LABEL,
  pendingVerdict,
  type PendingItem,
} from "@/features/delivery/PendingPromotions";
import { PrLink } from "@/features/delivery/refs";
import { pendingRequirements } from "@/features/delivery/requirements";
import { CandidateStatePill, type CandidateRow } from "@/features/releases/CandidateTable";
import { CANDIDATES_PANEL_ID, candidatesHref, environmentsHref } from "@/lib/routes";
import type { RepoDevModeState } from "@/features/governance/dev-mode";
import type { Attention } from "./attention";

function PendingRow({ item, devMode }: { item: PendingItem; devMode: boolean }) {
  const { pr, env, monorepo } = item;
  const { tone, label } = pendingVerdict(pendingRequirements(pr, env, devMode));
  return (
    <li className="row-between">
      <span className="row-inline wrap">
        <Link href={environmentsHref(monorepo)}>
          <strong>{monorepo}</strong>
        </Link>
        <span>
          {KIND_LABEL[pr.kind]}
          {pr.candidate !== null && ` ${pr.candidate}`} para{" "}
          <strong>{pr.environment ?? "?"}</strong>
        </span>
        <PrLink pr={pr} />
      </span>
      <StatusPill tone={tone}>{label}</StatusPill>
    </li>
  );
}

function CandidateItem({ row }: { row: CandidateRow }) {
  return (
    <li className="row-between">
      <span className="row-inline wrap">
        <Link href={candidatesHref(row.monorepo)}>
          <strong>{row.monorepo}</strong>
        </Link>
        <span>
          candidata {row.number}
          {row.from && row.to && (
            <span className="subtle">
              {" "}
              ({row.from} → {row.to})
            </span>
          )}
        </span>
      </span>
      <CandidateStatePill state={row.state} />
    </li>
  );
}

/**
 * Painel compacto da página de monorepos: o que pede ação agora em todos os monorepos do
 * escopo. Cada linha leva à seção do monorepo, onde está o detalhe (e o botão Promover).
 */
export function AttentionPanel({
  attention,
  devModes,
}: {
  attention: Attention;
  /** Modo dev efetivo por monorepo (o da org ou o do `hermes.yml`). */
  devModes: Record<string, RepoDevModeState>;
}) {
  return (
    <div className="grid-2">
      <Panel
        title="Promoções pendentes"
        icon={<GitPullRequestArrow size={16} aria-hidden />}
        hint="PRs abertos pelo Hermes e se já podem entrar. O detalhe fica em Ambientes."
      >
        {attention.pending.length === 0 ? (
          <EmptyState compact icon={GitPullRequestArrow}>
            Nenhum PR de promoção aberto.
          </EmptyState>
        ) : (
          <ul className="item-list" aria-label="Promoções pendentes">
            {attention.pending.map((item) => (
              <PendingRow
                key={`${item.monorepo}#${item.pr.number}`}
                item={item}
                devMode={devModes[item.monorepo]?.effective ?? false}
              />
            ))}
          </ul>
        )}
      </Panel>
      <Panel
        id={CANDIDATES_PANEL_ID}
        title="Candidatas em andamento"
        icon={<BadgeCheck size={16} aria-hidden />}
        hint="Aguardando aceite (UAT) ou a ida para produção. O histórico fica em Candidatas."
      >
        {attention.candidates.length === 0 ? (
          <EmptyState compact icon={BadgeCheck}>
            Nenhuma candidata esperando aceite ou produção.
          </EmptyState>
        ) : (
          <ul className="item-list" aria-label="Candidatas em andamento">
            {attention.candidates.map((row) => (
              <CandidateItem key={`${row.monorepo}#${row.key}`} row={row} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
