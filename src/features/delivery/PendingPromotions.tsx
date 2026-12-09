import { GitPullRequestArrow, Hand } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Time } from "@/components/ui/Time";
import { WAITING_LABEL, type WaitingAction, type WaitingOf } from "@/features/promotion/waiting";
import type { CandidateView } from "@/features/releases/candidates";
import { parseTitleStep } from "@/lib/data/trail";
import type { EnvironmentConfig, PromotionPullRequest } from "@/lib/data/types";
import type { Tone } from "@/lib/labels";
import { PrLink } from "./refs";
import { isReady, pendingRequirements, type Requirement } from "./requirements";

export interface PendingItem {
  monorepo: string;
  pr: PromotionPullRequest;
  env: EnvironmentConfig | null;
  /** O PR espera uma ação de quem está no portal ("esperando você"). */
  waiting?: WaitingAction | null;
}

export const KIND_LABEL: Record<PromotionPullRequest["kind"], string> = {
  promotion: "promoção",
  rollback: "rollback",
  candidate: "candidata",
};

/** Primeira letra minúscula, menos em nome próprio ("Hermes CI vermelho"). */
const lower = (text: string) =>
  text.startsWith("Hermes") ? text : text.charAt(0).toLowerCase() + text.slice(1);

/**
 * Resumo do que falta para o PR entrar, dizendo quem age: "pronto: falta o merge (quem tem
 * escrita)", "bloqueado: Hermes CI vermelho", "aguardando: Hermes CI rodando".
 */
export function pendingVerdict(requirements: Requirement[]): { tone: Tone; label: string } {
  if (isReady(requirements)) {
    const merge = requirements.find((r) => r.id === "merge");
    return merge?.tone === "ok"
      ? { tone: "ok", label: "pronto: entra sozinho" }
      : { tone: "ok", label: "pronto: falta o merge (quem tem escrita)" };
  }
  const bad = requirements.find((r) => r.tone === "bad");
  if (bad) return { tone: "bad", label: `bloqueado: ${lower(bad.label)}` };
  const waiting = requirements.find((r) => r.tone === "warn" && r.id !== "merge");
  return { tone: "warn", label: waiting ? `aguardando: ${lower(waiting.label)}` : "aguardando" };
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

/** `etapa 3/5 · root 0.3.0 → 0.3.1`, do fim do título (engine v0.40.0+). */
function TitleStep({ title }: { title: string }) {
  const step = parseTitleStep(title);
  if (!step) return null;
  return (
    <span className="subtle">
      etapa {step.step} de {step.total}
      {step.moves && <> · {step.moves}</>}
    </span>
  );
}

function PendingCard({ item, devMode }: { item: PendingItem; devMode: boolean }) {
  const { pr, env, waiting } = item;
  const requirements = pendingRequirements(pr, env, devMode);
  const { tone, label } = pendingVerdict(requirements);
  return (
    <li className={`pending-card tone-${tone}${waiting ? " is-waiting" : ""}`}>
      <div className="row-between">
        <span className="row-inline">
          <span>
            {KIND_LABEL[pr.kind]}
            {pr.candidate !== null && ` ${pr.candidate}`} para{" "}
            <strong>{pr.environment ?? "?"}</strong>
          </span>
          <PrLink pr={pr} />
          {pr.sha7 && <span className="subtle mono">{pr.sha7}</span>}
          <TitleStep title={pr.title} />
        </span>
        <span className="row-inline">
          {waiting && (
            <StatusPill tone="warn" icon={Hand}>
              {WAITING_LABEL[waiting]}
            </StatusPill>
          )}
          <StatusPill tone={tone}>{label}</StatusPill>
        </span>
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
export function PendingPromotions({ items, devMode }: { items: PendingItem[]; devMode: boolean }) {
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
        <PendingCard key={`${item.monorepo}#${item.pr.number}`} item={item} devMode={devMode} />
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
  waitingOf: WaitingOf = () => null,
): PendingItem[] {
  return pending.map((pr) => {
    // O PR de candidata só adiciona o manifesto: os targets vêm dele.
    const manifest = candidates.find((c) => c.pr?.number === pr.number);
    const targets = manifest ? manifest.targets.map((t) => t.target) : pr.targets;
    return {
      monorepo,
      pr: { ...pr, targets },
      env: environments.find((e) => e.name === pr.environment) ?? null,
      waiting: waitingOf(pr),
    };
  });
}
