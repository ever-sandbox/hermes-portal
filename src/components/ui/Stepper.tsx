import { Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export type StepStatus = "complete" | "current" | "upcoming";

export interface StepperStep {
  n: number;
  label: string;
  hint?: string;
  status: StepStatus;
  /** Dá para ir até ele (passos já alcançados). */
  reachable: boolean;
}

const SR_STATUS: Record<StepStatus, string> = {
  complete: "concluído",
  current: "passo atual",
  upcoming: "ainda não",
};

function StepBody({ step }: { step: StepperStep }) {
  return (
    <>
      <span className="stepper-marker" aria-hidden>
        {step.status === "complete" ? <Check size={14} strokeWidth={3} /> : step.n}
      </span>
      <span className="stepper-text">
        <span className="stepper-label">{step.label}</span>
        {step.hint && <span className="stepper-hint">{step.hint}</span>}
        <span className="visually-hidden">
          {" "}
          (passo {step.n}, {SR_STATUS[step.status]})
        </span>
      </span>
    </>
  );
}

/**
 * Passos de um fluxo (lista ordenada). O atual tem `aria-current="step"`; os já alcançados são
 * botões que enviam o formulário `form` (guardam o que foi digitado, sem JavaScript) ou links;
 * os demais ficam desabilitados. Tudo alcançável por Tab, com foco visível.
 */
export function Stepper({
  steps,
  label,
  form,
  name = "ir",
  hrefFor,
}: {
  steps: readonly StepperStep[];
  label: string;
  /** `id` do formulário que os botões enviam (com `name=passo:<n>`). */
  form?: string;
  name?: string;
  hrefFor?: (n: number) => string;
}) {
  const item = (step: StepperStep): ReactNode => {
    const body = <StepBody step={step} />;
    if (step.status === "current") {
      return (
        <span className="stepper-item" aria-current="step">
          {body}
        </span>
      );
    }
    if (step.reachable && form) {
      return (
        <button
          type="submit"
          form={form}
          name={name}
          value={`passo:${step.n}`}
          formNoValidate
          className="stepper-item"
        >
          {body}
        </button>
      );
    }
    if (step.reachable && hrefFor) {
      return (
        <Link href={hrefFor(step.n)} className="stepper-item">
          {body}
        </Link>
      );
    }
    return (
      <span className="stepper-item" aria-disabled="true">
        {body}
      </span>
    );
  };
  return (
    <nav aria-label={label} className="stepper">
      <ol className="stepper-list">
        {steps.map((step) => (
          <li key={step.n} className={`stepper-step stepper-${step.status}`}>
            {item(step)}
          </li>
        ))}
      </ol>
    </nav>
  );
}
