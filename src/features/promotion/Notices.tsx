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
import { PrLink } from "@/features/delivery/refs";
import type { PromotionPlan } from "./eligibility";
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

type SentResult = { env: string; runId: string | null; simulated: boolean };

/** Link da execução do disparo (ou da lista, se o GitHub ainda não mostrou a execução). */
function RunLink({ repo, runId }: { repo: string; runId: string | null }) {
  const run = runId ? runUrl(repo, runId) : null;
  return run ? (
    <GitHubLink href={run}>Ver a execução do {PROMOTE_WORKFLOW}</GitHubLink>
  ) : (
    <GitHubLink href={workflowUrl(repo)}>Ver as execuções do {PROMOTE_WORKFLOW}</GitHubLink>
  );
}

function SentNotice({ result, repo }: { result: SentResult; repo: string }) {
  return (
    <Notice tone="info" icon={<CircleCheck size={16} aria-hidden />}>
      <p>
        <strong>Pedido enviado: promover para {result.env}.</strong> O Hermes está abrindo o PR;
        esta página se atualiza sozinha até ele aparecer (leva menos de um minuto).
      </p>
      {result.simulated ? (
        <p className="subtle">Exemplo (fixtures): nada foi disparado de verdade.</p>
      ) : (
        <p>
          <RunLink repo={repo} runId={result.runId} />
        </p>
      )}
    </Notice>
  );
}

/** Resultado do pedido: o PR, quando já existe; senão o link da execução e "aguarde". */
export function ResultNotice({
  query,
  repo,
  plan = null,
}: {
  query: PromotionQuery;
  repo: string;
  plan?: PromotionPlan | null;
}) {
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
  const opened = !result.simulated && plan?.status === "open-pr" ? plan.openPr : null;
  if (!opened) return <SentNotice result={result} repo={repo} />;
  return (
    <Notice tone="info" icon={<CircleCheck size={16} aria-hidden />}>
      <p>
        <strong>Pedido atendido: o Hermes abriu o PR para {result.env}.</strong>{" "}
        <PrLink pr={opened} /> Agora é com o PR: Hermes CI, aprovação e merge.
      </p>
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
