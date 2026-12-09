import { CircleCheck, CircleDashed, ExternalLink, Hand, Hourglass, Route } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { Panel } from "@/components/ui/Panel";
import { StatusPill } from "@/components/ui/StatusPill";
import { Time } from "@/components/ui/Time";
import { viewerRole, viewerSource } from "@/lib/data";
import { trailWaitsFor, type StageMark, type Trail } from "@/lib/data/trail";
import type { Monorepo } from "@/lib/data/types";
import { errorFields, log } from "@/lib/log";

const MARK = {
  done: { icon: CircleCheck, tone: "ok", text: "feito" },
  waiting: { icon: Hourglass, tone: "warn", text: "esperando" },
  todo: { icon: CircleDashed, tone: "neutral", text: "ainda não" },
} as const satisfies Record<StageMark, unknown>;

/** `código ✅ → dev ✅ → homolog ⏳ → candidata ○ → prod ○`, uma pílula por etapa. */
export function TrailPath({ trail }: { trail: Trail }) {
  return (
    <ol className="trail-path" aria-label="Etapas até produção">
      {trail.stages.map((stage, i) => {
        const { icon, tone, text } = MARK[stage.mark];
        return (
          <li key={`${stage.label}-${i}`} className={`trail-step trail-${stage.mark}`}>
            <StatusPill tone={tone} icon={icon}>
              {stage.label}
              <span className="visually-hidden"> ({text})</span>
            </StatusPill>
          </li>
        );
      })}
    </ol>
  );
}

/** Uma leitura por requisição: a página dispara cedo (`preloadTrail`) e o painel reaproveita. */
const safeTrail = cache(async (monorepo: Monorepo, pr: number): Promise<Trail | null> => {
  try {
    return await (await viewerSource()).getTrail(monorepo.name, pr);
  } catch (error) {
    unstable_rethrow(error);
    log("warn", "trail.unavailable", { monorepo: monorepo.name, pr, ...errorFields(error) });
    return null;
  }
});

/** Começa a ler o caminho até produção junto com os dados da página (sem esperar). */
export function preloadTrail(monorepo: Monorepo, pr: number): void {
  void safeTrail(monorepo, pr);
}

/** "Caminho até produção" do PR de código: o mesmo comentário que o Hermes mantém no PR. */
export async function TrailPanel({ monorepo, pr }: { monorepo: Monorepo; pr: number }) {
  const trail = await safeTrail(monorepo, pr);
  if (!trail) return null;
  const mine = trailWaitsFor(trail, await viewerRole(monorepo.repo));
  return (
    <Panel
      title="Caminho até produção"
      icon={<Route size={16} aria-hidden />}
      hint="Onde esta mudança está e o que falta. Lido do comentário que o Hermes atualiza no PR a cada etapa."
      actions={
        trail.url && (
          <a href={trail.url} rel="noreferrer" target="_blank" className="row-inline">
            comentário no PR <ExternalLink size={12} aria-hidden />
          </a>
        )
      }
    >
      <div className="stack-xs">
        <TrailPath trail={trail} />
        {trail.arrived || !trail.next ? (
          <p>
            <strong>Chegou à produção.</strong>
          </p>
        ) : (
          <p className="row-inline wrap">
            <strong>Próximo passo:</strong> {trail.next}.
            {mine && (
              <StatusPill tone="warn" icon={Hand}>
                esperando você
              </StatusPill>
            )}
          </p>
        )}
        {trail.versions.length > 0 && (
          <p className="subtle">
            {trail.versions.map((v) => `${v.target} ${v.version ?? "—"}`).join(" · ")}
          </p>
        )}
        {trail.updatedAt && (
          <p className="subtle">
            atualizado <Time iso={trail.updatedAt} />
          </p>
        )}
      </div>
    </Panel>
  );
}
