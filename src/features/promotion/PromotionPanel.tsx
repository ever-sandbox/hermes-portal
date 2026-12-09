import { CircleAlert, Rocket } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { DISPATCH_ERROR_MESSAGE, canDispatch, type PromoteCapability } from "@/lib/data/promotion";
import { AuthBar } from "./AuthBar";
import type { PromotionPlan } from "./eligibility";
import { CapabilityNotices, ResultNotice } from "./Notices";
import { PlanCard } from "./PlanCard";
import { PromoteDialog } from "./PromoteDialog";
import type { PromotionQuery } from "./query";

/** Confirmação pedida na URL, se o destino ainda pode receber e dá para disparar daqui. */
function dialogPlan(plans: PromotionPlan[], query: PromotionQuery, capability: PromoteCapability) {
  const open = query.open;
  if (!open || !canDispatch(capability)) return null;
  const plan = plans.find((p) => p.env.name === open.env);
  const ok =
    plan?.status === "ready" &&
    (open.target === "" || plan.items.some((i) => i.target === open.target));
  return ok ? plan : null;
}

/** "Pode receber": por destino, o que mudaria e o botão (ou o PR aberto, ou "congelado"). */
export function PromotionPanel({
  monorepo,
  plans,
  capability,
  query,
  here,
}: {
  monorepo: string;
  plans: PromotionPlan[];
  capability: PromoteCapability;
  query: PromotionQuery;
  here: string;
}) {
  const dialog = dialogPlan(plans, query, capability);
  const requestedEnv = query.result?.ok ? query.result.env : null;
  return (
    <Panel
      id="promover"
      title="Pode receber"
      icon={<Rocket size={16} aria-hidden />}
      hint="Para cada ambiente, o que está no ambiente de onde ele vem e ainda não chegou nele. Promover só pede ao Hermes que abra o PR: aprovação e gates continuam no PR."
      actions={<AuthBar capability={capability} here={here} />}
    >
      <div className="stack-sm">
        <ResultNotice
          query={query}
          repo={capability.repo}
          plan={plans.find((p) => p.env.name === requestedEnv) ?? null}
        />
        <CapabilityNotices capability={capability} query={query} />
        {query.open && !dialog && canDispatch(capability) && (
          <div className="notice notice-warn" role="status">
            <CircleAlert size={16} aria-hidden />
            <p>{DISPATCH_ERROR_MESSAGE["not-allowed"]}</p>
          </div>
        )}
        {plans.length === 0 ? (
          <EmptyState compact title="Nenhum ambiente recebe promoção">
            Diga de onde cada ambiente vem (<code>promove_de</code>) nos ambientes do{" "}
            <code>hermes.yml</code>.
          </EmptyState>
        ) : (
          <ul className="plain plan-list">
            {plans.map((plan) => (
              <PlanCard
                key={plan.env.name}
                plan={plan}
                monorepo={monorepo}
                capability={capability}
                here={here}
                requested={plan.env.name === requestedEnv}
              />
            ))}
          </ul>
        )}
      </div>
      {dialog && query.open && (
        <PromoteDialog
          plan={dialog}
          target={query.open.target}
          monorepo={monorepo}
          capability={capability}
          here={here}
        />
      )}
    </Panel>
  );
}
