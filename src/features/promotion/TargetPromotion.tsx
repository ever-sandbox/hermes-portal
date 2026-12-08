import { Tags } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import type { MonorepoData } from "@/features/monorepos/load";
import { getPromoteCapability } from "@/lib/data/dispatch";
import { targetHref } from "@/lib/routes";
import { promotionPlans } from "./eligibility";
import { loadWaiting } from "./load-waiting";
import { versionMatrix } from "./matrix";
import { PromotionPanel } from "./PromotionPanel";
import type { PromotionQuery } from "./query";
import { VersionMatrix } from "./VersionMatrix";
import { VersionsHint } from "./VersionsHint";

/** Página do target: a versão em cada ambiente e para onde ele pode ser promovido. */
export async function TargetPromotion({
  data,
  target,
  query,
}: {
  data: MonorepoData;
  target: string;
  query: PromotionQuery;
}) {
  const view = data.delivery;
  if (!view.targets.includes(target)) return null;
  const name = data.monorepo.name;
  const [capability, waitingOf] = await Promise.all([
    getPromoteCapability(data.monorepo),
    loadWaiting(data),
  ]);
  return (
    <>
      <Panel
        title="Versão por ambiente"
        icon={<Tags size={16} aria-hidden />}
        hint={<VersionsHint />}
        flush
      >
        <VersionMatrix
          monorepo={name}
          repo={data.monorepo.repo}
          environments={view.environments.map((e) => ({
            name: e.config.name,
            production: e.config.production,
          }))}
          rows={versionMatrix(view, target, waitingOf)}
          showTarget={false}
        />
      </Panel>
      <PromotionPanel
        monorepo={name}
        plans={promotionPlans(view, target)}
        capability={capability}
        query={query}
        here={targetHref(name, target)}
      />
    </>
  );
}
