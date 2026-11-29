import { ExternalLink, LogIn, Rocket } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { canDispatch, workflowUrl, type PromoteCapability } from "@/lib/data/promotion";
import { openHref } from "./query";

/**
 * O que aparece no lugar do botão "Promover": o botão (abre a confirmação), o link do "Run
 * workflow" no GitHub (sem login nem token) ou nada (workflow ausente: o painel avisa).
 */
export function PromoteControl({
  capability,
  here,
  env,
  target,
  label,
}: {
  capability: PromoteCapability;
  here: string;
  env: string;
  target: string;
  label: string;
}) {
  if (capability.workflow === "missing" || capability.workflow === "disabled") return null;
  if (canDispatch(capability)) {
    return (
      <ButtonLink href={openHref(here, env, target)} variant="primary">
        <Rocket size={16} aria-hidden /> {label}
      </ButtonLink>
    );
  }
  if (capability.mode === "oauth" && capability.workflow === "present") {
    return (
      <a className="btn btn-secondary" href={`/auth/login?voltar=${encodeURIComponent(here)}`}>
        <LogIn size={16} aria-hidden /> Entrar para promover
      </a>
    );
  }
  return (
    <a
      className="btn btn-secondary"
      href={workflowUrl(capability.repo)}
      rel="noreferrer"
      target="_blank"
      title={`No GitHub: Run workflow, ambiente ${env}${target ? `, target ${target}` : ", target vazio"}`}
    >
      <ExternalLink size={16} aria-hidden /> Run workflow no GitHub
      <span className="visually-hidden">
        {" "}
        (abre o GitHub em nova aba; escolha ambiente {env}
        {target ? ` e target ${target}` : " e deixe o target vazio"})
      </span>
    </a>
  );
}
