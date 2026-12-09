import {
  ArrowRight,
  BadgeCheck,
  CircleCheck,
  GitPullRequestArrow,
  Hourglass,
  Snowflake,
} from "lucide-react";
import Link from "next/link";
import { StatusPill } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { Term } from "@/components/ui/Term";
import { PrLink } from "@/features/delivery/refs";
import type { PromoteCapability } from "@/lib/data/promotion";
import type { Tone } from "@/lib/labels";
import { targetHref } from "@/lib/routes";
import { awaitingPr, type PlanStatus, type PromotionPlan } from "./eligibility";
import { AutoRefresh } from "./AutoRefresh";
import { GLOSSARY } from "./glossary";
import { PromoteControl } from "./PromoteControl";
import { VersionWithDigest } from "./VersionBadge";

const STATUS: Record<PlanStatus, { tone: Tone; label: string }> = {
  ready: { tone: "warn", label: "pode receber" },
  "open-pr": { tone: "warn", label: "PR aberto" },
  frozen: { tone: "bad", label: "congelado" },
  "up-to-date": { tone: "ok", label: "em dia" },
  "no-source": { tone: "neutral", label: "origem desconhecida" },
};

/** Produção não recebe direto: a promoção gera uma candidata que precisa de aceite. */
export function CandidateNote({ env }: { env: string }) {
  return (
    <p className="note-line subtle">
      <BadgeCheck size={14} aria-hidden />
      <span>
        <strong>{env}</strong> é produção: promover gera uma{" "}
        <Term label={GLOSSARY.candidate}>
          <strong>candidata</strong>
        </Term>{" "}
        (PR de candidata). Ela só entra em {env} depois do aceite (UAT) e da aprovação.
      </span>
    </p>
  );
}

/** Pedido enviado, PR ainda não visível: aviso e atualização automática da página. */
function RequestedLine({ env }: { env: string }) {
  return (
    <p className="row-inline subtle" role="status">
      <Hourglass size={14} aria-hidden /> Pedido enviado. O Hermes está abrindo o PR para {env};
      esta página se atualiza sozinha até ele aparecer.
      <AutoRefresh />
    </p>
  );
}

function StatusLine({ plan, requested }: { plan: PromotionPlan; requested: boolean }) {
  const env = plan.env.name;
  if (awaitingPr(plan, requested ? env : null)) return <RequestedLine env={env} />;
  if (plan.status === "frozen") {
    return (
      <p className="note-line subtle">
        <Snowflake size={14} aria-hidden />
        <span>
          <Term label={GLOSSARY.frozen}>Congelado</Term>: o hermes.yml pausou {env}
          (ciclo.entrega.pausar). Ninguém promove até liberar.
        </span>
      </p>
    );
  }
  if (plan.status === "open-pr" && plan.openPr) {
    return (
      <p className="row-inline subtle">
        <GitPullRequestArrow size={14} aria-hidden /> Já existe um pedido aberto para {env}:{" "}
        <PrLink pr={plan.openPr} /> Acompanhe por lá (CI, aprovação e merge).
      </p>
    );
  }
  if (plan.status === "up-to-date") {
    return (
      <p className="row-inline subtle">
        <CircleCheck size={14} aria-hidden /> {env} já tem tudo o que está em {plan.source}.
      </p>
    );
  }
  if (plan.status === "no-source") {
    return (
      <p className="subtle">
        Este ambiente vem de {plan.source}, que não está na lista de ambientes do{" "}
        <code>hermes.yml</code>.
      </p>
    );
  }
  return null;
}

/** Um destino: de onde recebe, o estado e os targets que mudariam (de → para). */
export function PlanCard({
  plan,
  monorepo,
  capability,
  here,
  requested = false,
}: {
  plan: PromotionPlan;
  monorepo: string;
  capability: PromoteCapability;
  here: string;
  /** Acabou de ser pedido daqui (resultado na URL): esconde o botão enquanto o PR não aparece. */
  requested?: boolean;
}) {
  const env = plan.env.name;
  const waiting = awaitingPr(plan, requested ? env : null);
  const ready = plan.status === "ready" && !waiting;
  const { tone, label } = waiting
    ? { tone: "neutral" as Tone, label: "pedido enviado" }
    : STATUS[plan.status];
  return (
    <li className={`plan-card tone-${tone}`}>
      <div className="row-between">
        <span className="row-inline plan-title">
          <span className="mono">{plan.source}</span>
          <ArrowRight size={14} aria-label="para" />
          <strong className="mono">{env}</strong>
          <StatusPill tone={tone}>{label}</StatusPill>
        </span>
        {ready && plan.items.length > 1 && (
          <PromoteControl
            capability={capability}
            here={here}
            env={env}
            target=""
            label={`Promover todos (${plan.items.length})`}
          />
        )}
      </div>
      {plan.production && <CandidateNote env={env} />}
      <StatusLine plan={plan} requested={requested} />
      {plan.items.length > 0 && (
        <Table
          caption={`O que ${env} pode receber de ${plan.source}`}
          head={["Target", `Hoje em ${env}`, `Vem de ${plan.source}`, ...(ready ? [""] : [])]}
        >
          {plan.items.map((item) => (
            <tr key={item.target}>
              <th scope="row">
                <Link href={targetHref(monorepo, item.target)}>{item.target}</Link>
              </th>
              <td>
                <VersionWithDigest info={item.current} />
              </td>
              <td>
                <VersionWithDigest info={item.next} />
              </td>
              {ready && (
                <td className="cell-action">
                  <PromoteControl
                    capability={capability}
                    here={here}
                    env={env}
                    target={item.target}
                    label={plan.items.length > 1 ? "Só este" : "Promover"}
                  />
                </td>
              )}
            </tr>
          ))}
        </Table>
      )}
    </li>
  );
}
