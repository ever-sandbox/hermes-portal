import { ArrowRight, Rocket } from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { CSRF_FIELD } from "@/lib/auth/csrf";
import { MOTIVO_MAX, MOTIVO_MIN, type PromoteCapability } from "@/lib/data/promotion";
import { promoteAction } from "./actions";
import type { PromotionPlan } from "./eligibility";
import { CandidateNote } from "./PlanCard";
import { openHref, withoutPromotion } from "./query";
import { SubmitButton } from "./SubmitButton";
import { VersionBadge } from "./VersionBadge";

function Hidden({ name, value }: { name: string; value: string }) {
  return <input type="hidden" name={name} value={value} />;
}

/**
 * Confirmação da promoção: destino, targets e versões de → para, e o motivo. Renderizada no
 * servidor a partir da URL (`?promover=`); o envio é uma Server Action (funciona sem JS). Com JS,
 * `Modal` cuida do teclado (Esc, foco preso e devolvido ao botão "Promover").
 */
export function PromoteDialog({
  plan,
  target,
  monorepo,
  capability,
  here,
}: {
  plan: PromotionPlan;
  target: string;
  monorepo: string;
  capability: PromoteCapability;
  here: string;
}) {
  const env = plan.env.name;
  const items = target ? plan.items.filter((i) => i.target === target) : plan.items;
  const who =
    capability.mode === "oauth"
      ? `em nome de ${capability.login}`
      : "com o token de serviço (desenvolvimento)";
  return (
    <Modal
      id="promover-dialogo"
      labelledBy="promover-titulo"
      closeHref={withoutPromotion(here)}
      triggerHref={openHref(here, env, target)}
    >
      <h2 id="promover-titulo" className="row-inline">
        <Rocket size={18} aria-hidden /> Promover para {env}
      </h2>
      <p>
        De <strong>{plan.source}</strong> para <strong>{env}</strong>. O Hermes abre um PR de
        promoção; nada muda em {env} até o PR passar nos gates e entrar.
      </p>
      {plan.production && <CandidateNote env={env} />}
      <ul className="plain dialog-items" aria-label="Targets e versões">
        {items.map((item) => (
          <li key={item.target} className="row-inline">
            <strong>{item.target}</strong>
            <VersionBadge info={item.current} />
            <ArrowRight size={14} aria-label="para" />
            <VersionBadge info={item.next} />
          </li>
        ))}
      </ul>
      <form action={promoteAction} className="stack-sm">
        <Hidden name={CSRF_FIELD} value={capability.csrf} />
        <Hidden name="monorepo" value={monorepo} />
        <Hidden name="ambiente" value={env} />
        <Hidden name="target" value={target} />
        <Hidden name="voltar" value={here} />
        <label className="field">
          <span>Motivo (vai no PR)</span>
          <textarea
            name="motivo"
            required
            minLength={MOTIVO_MIN}
            maxLength={MOTIVO_MAX}
            rows={3}
            autoFocus
            data-autofocus
            placeholder="Ex.: levar a correção do frete para o teste do time de QA"
          />
        </label>
        <p className="subtle">
          O pedido vai {who}
          {capability.simulated ? " (exemplo: nada sai do portal)" : ""}.
        </p>
        <div className="row">
          <SubmitButton>Pedir a promoção</SubmitButton>
          <Link href={withoutPromotion(here)} className="btn btn-ghost">
            Cancelar
          </Link>
        </div>
      </form>
    </Modal>
  );
}
