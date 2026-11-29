import {
  CircleAlert,
  CircleCheck,
  CircleX,
  ExternalLink,
  FlaskConical,
  KeyRound,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  DISPATCH_ERROR_MESSAGE,
  PROMOTE_WORKFLOW,
  runUrl,
  workflowUrl,
  type PromoteCapability,
} from "@/lib/data/promotion";
import type { PromotionQuery } from "./query";

function Notice({ tone, icon, children }: { tone: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className={`notice notice-${tone}`} role="status">
      {icon}
      <div>{children}</div>
    </div>
  );
}

function GitHubLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} rel="noreferrer" target="_blank" className="row-inline">
      {children}
      <span className="visually-hidden"> (abre o GitHub em nova aba)</span>
      <ExternalLink size={12} aria-hidden />
    </a>
  );
}

/** Resultado do pedido: link da execução (ou da lista) e "o PR aparece em instantes". */
export function ResultNotice({ query, repo }: { query: PromotionQuery; repo: string }) {
  const result = query.result;
  if (!result) return null;
  if (!result.ok) {
    return (
      <Notice tone="bad" icon={<CircleX size={16} aria-hidden />}>
        <p>
          <strong>Promoção para {result.env || "?"} não foi pedida.</strong>{" "}
          {DISPATCH_ERROR_MESSAGE[result.code]}
        </p>
      </Notice>
    );
  }
  const run = result.runId ? runUrl(repo, result.runId) : null;
  return (
    <Notice tone="info" icon={<CircleCheck size={16} aria-hidden />}>
      <p>
        <strong>Pedido enviado: promover para {result.env}.</strong> O Hermes está abrindo o PR; ele
        aparece em instantes em &quot;PRs de promoção pendentes&quot; (recarregue a página).
      </p>
      {result.simulated ? (
        <p className="subtle">Exemplo (fixtures): nada foi disparado de verdade.</p>
      ) : (
        <p>
          {run ? (
            <GitHubLink href={run}>Ver a execução do {PROMOTE_WORKFLOW}</GitHubLink>
          ) : (
            <GitHubLink href={workflowUrl(repo)}>Ver as execuções do {PROMOTE_WORKFLOW}</GitHubLink>
          )}
        </p>
      )}
    </Notice>
  );
}

const WORKFLOW_NOTICE: Partial<Record<PromoteCapability["workflow"], ReactNode>> = {
  missing: (
    <>
      Este repositório ainda não tem o <code>{PROMOTE_WORKFLOW}</code> (atualize o engine). Até lá,
      dá para ver o que pode ser promovido, mas o pedido não sai daqui.
    </>
  ),
  disabled: (
    <>
      O <code>{PROMOTE_WORKFLOW}</code> está desativado no GitHub (Actions → habilitar o workflow).
    </>
  ),
  unknown: (
    <>
      Não deu para conferir se o <code>{PROMOTE_WORKFLOW}</code> existe. Os botões abrem o GitHub.
    </>
  ),
};

/** Como o pedido sai daqui, quando o workflow existe. */
function ModeNotice({ capability }: { capability: PromoteCapability }) {
  if (capability.mode === "service-token") {
    return (
      <Notice tone="warn" icon={<KeyRound size={16} aria-hidden />}>
        <p>
          <strong>Disparo com token de serviço (desenvolvimento).</strong> O pedido sai em nome do
          token, não de quem clicou. Em produção, configure o login com GitHub.
        </p>
      </Notice>
    );
  }
  if (capability.mode === "link") {
    return (
      <Notice tone="info" icon={<ExternalLink size={16} aria-hidden />}>
        <p>
          Sem login configurado: os botões abrem o workflow no GitHub. Lá, clique em{" "}
          <strong>Run workflow</strong> e escolha o ambiente (e o target, ou deixe vazio para
          todos).
        </p>
      </Notice>
    );
  }
  return null;
}

/** Faixas sobre como o disparo vai acontecer (workflow ausente, token de serviço, exemplos). */
export function CapabilityNotices({
  capability,
  query,
}: {
  capability: PromoteCapability;
  query: PromotionQuery;
}) {
  const present = capability.workflow === "present";
  const workflowNotice = WORKFLOW_NOTICE[capability.workflow];
  return (
    <>
      {query.loginError && (
        <Notice tone="bad" icon={<CircleX size={16} aria-hidden />}>
          <p>Não deu para entrar com o GitHub (pedido expirado ou recusado). Tente de novo.</p>
        </Notice>
      )}
      {workflowNotice && (
        <Notice tone="warn" icon={<CircleAlert size={16} aria-hidden />}>
          <p>{workflowNotice}</p>
        </Notice>
      )}
      {present && <ModeNotice capability={capability} />}
      {present && capability.simulated && capability.mode !== "link" && (
        <Notice tone="info" icon={<FlaskConical size={16} aria-hidden />}>
          <p>Exemplos (fixtures): o pedido é simulado e nada sai do portal.</p>
        </Notice>
      )}
      {capability.notice && (
        <Notice tone="warn" icon={<CircleAlert size={16} aria-hidden />}>
          <p>{capability.notice}</p>
        </Notice>
      )}
    </>
  );
}
