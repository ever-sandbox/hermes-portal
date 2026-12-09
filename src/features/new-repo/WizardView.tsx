import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Stepper, type StepperStep } from "@/components/ui/Stepper";
import { Tag } from "@/components/ui/StatusPill";
import { loadGovernance } from "@/features/governance/load";
import { viewerSource } from "@/lib/data";
import { getNewRepoCapability } from "@/lib/data/new-repo";
import { isNewRepoError } from "@/lib/data/new-repo-result";
import { decodeDraft, encodeDraft, one, type Query } from "./draft";
import { ErrorSummary } from "./ErrorSummary";
import { TIPO_LABEL, TIPO_TITLE } from "./labels";
import { NEW_REPO_HOME } from "./routes";
import { repoName, type Draft, type Tipo } from "./spec";
import { StepProduct } from "./steps/StepProduct";
import { StepReview } from "./steps/StepReview";
import { StepSecurity } from "./steps/StepSecurity";
import { StepStack } from "./steps/StepStack";
import { StepTargets } from "./steps/StepTargets";
import { StepTeams } from "./steps/StepTeams";
import type { FieldErrors } from "./validate";
import { LAST_STEP } from "./validate";
import { WIZARD_PATH, navigate, parseStep, stepsFor, type StepInfo } from "./wizard";

const FORM_ID = "assistente";

const LEAD: Record<number, string> = {
  1: "Como o repositório vai se chamar e quem pode vê-lo.",
  2: "Os times que cuidam do código, do ciclo e das entregas.",
  3: "O que mora no repositório: cada target builda, testa e implanta sozinho.",
  /** Passo 3 do single repo. */
  33: "A tecnologia do repositório, o banco e a porta do app.",
  4: "O quanto os gates exigem. Os padrões já são seguros.",
  5: "Confira tudo. Ao pedir, um admin da plataforma recebe o pedido para aceitar.",
};

function stepperSteps(steps: StepInfo[], current: number, reached: number): StepperStep[] {
  return steps.map((s) => ({
    n: s.n,
    label: s.label,
    hint: s.hint,
    status: s.n === current ? "current" : s.n < current || s.n <= reached ? "complete" : "upcoming",
    reachable: s.n <= reached,
  }));
}

/** Admins da org em texto curto (`time plataforma`, `ana`). */
async function approversText(): Promise<string> {
  const { governance } = await loadGovernance();
  const names = governance.admins.map((a) => (a.kind === "team" ? `time ${a.team}` : a.login));
  return names.length > 0 ? names.join(", ") : "lista administradores do hermes-org.yml";
}

async function ownerOf(): Promise<string | null> {
  const source = await viewerSource();
  return source.governanceRepo?.split("/")[0] ?? (await source.listRepoRequests()).owner;
}

function StepBody({
  step,
  draft,
  errors,
  owner,
}: {
  step: number;
  draft: Draft;
  errors: FieldErrors;
  owner: string | null;
}) {
  const props = { draft, errors, form: FORM_ID };
  if (step === 1) return <StepProduct {...props} owner={owner} />;
  if (step === 2) return <StepTeams {...props} />;
  if (step === 3)
    return draft.tipo === "monorepo" ? <StepTargets {...props} /> : <StepStack {...props} />;
  return <StepSecurity {...props} />;
}

function Actions({ step, steps }: { step: number; steps: StepInfo[] }) {
  const next = steps[step];
  return (
    <div className="wizard-actions">
      {step > 1 && (
        <button type="submit" name="ir" value="voltar" className="btn btn-secondary">
          <ArrowLeft size={16} aria-hidden /> Voltar
        </button>
      )}
      {step < LAST_STEP && (
        <button type="submit" name="ir" value="avancar" className="btn btn-primary">
          Próximo{next ? `: ${next.label}` : ""} <ArrowRight size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}

function WizardAside({ steps, step, draft }: { steps: StepInfo[]; step: number; draft: Draft }) {
  const name = repoName(draft);
  return (
    <aside className="wizard-aside">
      <Stepper
        steps={stepperSteps(steps, step, draft.alcancado)}
        label="Passos do pedido"
        form={FORM_ID}
      />
      {name && (
        <p className="wizard-name">
          <span className="subtle">Nome</span>
          <span className="mono">{name}</span>
        </p>
      )}
    </aside>
  );
}

interface PanelProps {
  tipo: Tipo;
  step: number;
  steps: StepInfo[];
  draft: Draft;
  errors: FieldErrors;
  body: ReactNode;
}

/** O formulário GET do passo; na revisão, o corpo (com o envio por POST) fica fora dele. */
function WizardPanel({ tipo, step, steps, draft, errors, body }: PanelProps) {
  const review = step === LAST_STEP;
  const info = steps[step - 1] ?? steps[0];
  const lead = LEAD[tipo === "single" && step === 3 ? 33 : step];
  const errorList = Object.entries(errors).map(([field, message]) => ({ field, message }));
  return (
    <section className="panel wizard-panel" aria-labelledby="passo-titulo">
      <form id={FORM_ID} method="get" action={WIZARD_PATH[tipo]} noValidate className="wizard-form">
        <input type="hidden" name="passo" value={step} />
        <input type="hidden" name="spec" value={encodeDraft(draft)} />
        {/* Enter num campo = "Próximo" (o primeiro botão de envio do formulário). */}
        <button
          type="submit"
          name="ir"
          value="avancar"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden
        >
          Próximo
        </button>
        <header className="wizard-head">
          <p className="wizard-kicker">
            Passo {step} de {LAST_STEP}
          </p>
          <h2 id="passo-titulo">{info?.label}</h2>
          <p className="muted">{lead}</p>
        </header>
        <ErrorSummary errors={errorList} />
        {!review && body}
        {!review && <Actions step={step} steps={steps} />}
      </form>
      {review && <div className="wizard-review">{body}</div>}
    </section>
  );
}

/**
 * O wizard inteiro numa página do servidor: o estado mora na URL e cada botão é um envio de
 * formulário GET (funciona sem JavaScript). O passo 5 envia o pedido por Server Action.
 */
export async function WizardView({ tipo, query }: { tipo: Tipo; query: Query }) {
  await viewerSource();
  const draft0 = decodeDraft(one(query, "spec"), tipo);
  const outcome = navigate(draft0, parseStep(one(query, "passo")), query);
  if (outcome.kind === "redirect") redirect(outcome.href);
  const { step, draft, errors } = outcome;
  const steps = stepsFor(tipo);
  const erro = one(query, "erro");
  const [capability, approvers, owner] = await Promise.all([
    getNewRepoCapability(),
    approversText(),
    ownerOf(),
  ]);
  const body: ReactNode =
    step === LAST_STEP ? (
      <StepReview
        draft={draft}
        capability={capability}
        approvers={approvers}
        error={erro && isNewRepoError(erro) ? erro : null}
        wizardForm={FORM_ID}
      />
    ) : (
      <StepBody step={step} draft={draft} errors={errors} owner={owner} />
    );
  return (
    <div className="stack">
      <PageHeader
        title={TIPO_TITLE[tipo]}
        status={<Tag>{`Passo ${step} de ${LAST_STEP}`}</Tag>}
        actions={
          <Link href={NEW_REPO_HOME} className="btn btn-ghost">
            Cancelar
          </Link>
        }
      >
        Um {TIPO_LABEL[tipo].toLowerCase()} pronto para o Hermes e seguro desde o primeiro commit.
        Nada é criado até um admin da plataforma aceitar.
      </PageHeader>
      <div className="wizard">
        <WizardAside steps={steps} step={step} draft={draft} />
        <WizardPanel
          tipo={tipo}
          step={step}
          steps={steps}
          draft={draft}
          errors={errors}
          body={body}
        />
      </div>
    </div>
  );
}
