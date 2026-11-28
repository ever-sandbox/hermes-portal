import { CircleAlert, GitPullRequestArrow, Grid3x3, HelpCircle, Layers, Undo2 } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { environmentSync } from "@/features/monorepos/health";
import type { MonorepoData } from "@/features/monorepos/load";
import { monorepoHref } from "@/lib/routes";
import type { DeliveryEnvironment, DeliveryView } from "./derive";
import { DeliveryMatrix, WhyTable } from "./DeliveryMatrix";
import { EnvironmentColumns } from "./EnvironmentColumns";
import { loadGovernance } from "@/features/governance/load";
import { PendingPromotions, pendingItems } from "./PendingPromotions";
import { MergeInfo, PrLink } from "./refs";

/** Ambiente explicado por padrão: o pedido na URL, senão a produção, senão o último. */
export function focusEnvironment(
  view: DeliveryView,
  requested: string | null,
): DeliveryEnvironment | null {
  const envs = view.environments;
  return (
    envs.find((e) => e.config.name === requested) ??
    envs.find((e) => e.config.production) ??
    envs.at(-1) ??
    null
  );
}

function Notices({ data }: { data: MonorepoData }) {
  const messages = [data.deliveryError, data.delivery.configError].filter(Boolean);
  if (messages.length === 0) return null;
  return (
    <div className="notice notice-warn" role="status">
      <CircleAlert size={16} aria-hidden />
      <div>
        {messages.map((m) => (
          <p key={m}>{m}</p>
        ))}
        <p className="subtle">
          Sem o hermes.yml, os ambientes são os padrão (dev, homolog, prod), sem smoke nem
          congelamento.
        </p>
      </div>
    </div>
  );
}

function RollbackList({ view }: { view: DeliveryView }) {
  if (view.rollbacks.length === 0) return null;
  return (
    <Panel
      title="Rollbacks"
      icon={<Undo2 size={16} aria-hidden />}
      hint="PRs hermes: rollback mergeados."
    >
      <ul className="item-list">
        {view.rollbacks.map((pr) => (
          <li key={pr.number} className="row-inline wrap">
            <strong>{pr.environment ?? "?"}</strong>
            <PrLink pr={pr} />
            <MergeInfo pr={pr} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Aba "Ambientes": cadeia de ambientes, o que está em cada um e por quê, e rollbacks. */
export async function DeliveryPanel({
  data,
  requested,
}: {
  data: MonorepoData;
  requested: string | null;
}) {
  const view = data.delivery;
  const name = data.monorepo.name;
  const focus = focusEnvironment(view, requested);
  const { status } = await loadGovernance();
  const configs = view.environments.map((e) => e.config);
  const hrefFor = (env: string) =>
    `${monorepoHref(name)}?aba=ambientes&amb=${encodeURIComponent(env)}#porque`;
  if (view.environments.length === 0) {
    return (
      <Panel title="Ambientes">
        <EmptyState icon={Layers} title="Sem ambientes">
          Declare ciclo.ambientes no hermes.yml.
        </EmptyState>
      </Panel>
    );
  }
  return (
    <div className="stack">
      <Notices data={data} />
      <Panel
        title="PRs de promoção pendentes"
        icon={<GitPullRequestArrow size={16} aria-hidden />}
        hint="PRs abertos pelo Hermes e o que falta para cada um entrar (Hermes CI, aprovação, merge)."
      >
        <PendingPromotions
          items={pendingItems(name, view.pending, configs, view.candidates)}
          devMode={status === "active"}
        />
      </Panel>
      <Panel
        title="Ambientes"
        icon={<Layers size={16} aria-hidden />}
        hint="Digest lido de cada overlay GitOps (infra/kubernetes/kustomize/<target>/overlays/<ambiente>). Clique num ambiente para ver por quê."
      >
        <EnvironmentColumns
          environments={view.environments}
          sync={environmentSync(view)}
          hrefFor={hrefFor}
          selected={focus?.config.name ?? null}
          candidates={view.candidates}
        />
      </Panel>
      {focus && (
        <Panel
          id="porque"
          title={`O que está em ${focus.config.name} e por quê`}
          icon={<HelpCircle size={16} aria-hidden />}
          hint="Build que publicou o digest, PR que o levou ao ambiente, quem fez merge e quem aprovou."
          flush
        >
          <WhyTable env={focus} monorepo={name} />
        </Panel>
      )}
      <Panel title="Digest por ambiente" icon={<Grid3x3 size={16} aria-hidden />} flush>
        <DeliveryMatrix monorepo={name} targets={view.targets} environments={view.environments} />
      </Panel>
      <RollbackList view={view} />
    </div>
  );
}
