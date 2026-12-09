/**
 * Linhas de `delivery` do relatório (texto livre do engine) em itens com frase, ícone e link
 * (UX-P1-14). Só os formatos conhecidos viram frase; o resto aparece como veio, com as URLs em
 * link. Formatos do engine: `pr_branch.py` ("PR #46 aberto: <url>"), `hotfix_pr.py` e
 * `maintenance_delivery.py` ("PR #12 fechado (…)"), `promote.py` ("smoke <target>@<amb>: …").
 */
export type DeliveryKind = "opened" | "closed" | "smoke" | "other";

export interface DeliveryLine {
  kind: DeliveryKind;
  /** Frase para gente; em `other`, a linha original. */
  text: string;
  /** Link do PR, quando a linha traz. */
  href: string | null;
  /** Número do PR, quando há. */
  pr: number | null;
}

const OPENED = /^PR #(\d+) aberto: (https:\/\/\S+)$/;
const CLOSED = /^PR #(\d+) fechado(?: (.+))?$/;
const SMOKE = /^smoke ([^@\s]+)@(\S+): (.+)$/;

export function deliveryLine(line: string): DeliveryLine {
  const opened = OPENED.exec(line);
  if (opened) {
    const pr = Number(opened[1]);
    return { kind: "opened", text: `Abriu o PR #${pr}`, href: opened[2] ?? null, pr };
  }
  const closed = CLOSED.exec(line);
  if (closed) {
    const pr = Number(closed[1]);
    const why = closed[2] ? ` ${closed[2]}` : "";
    return { kind: "closed", text: `Fechou o PR #${pr}${why}`, href: null, pr };
  }
  const smoke = SMOKE.exec(line);
  if (smoke) {
    const [, target, env, detail] = smoke;
    return {
      kind: "smoke",
      text: `Teste rápido (smoke) de ${target} em ${env}: ${detail}`,
      href: null,
      pr: null,
    };
  }
  return { kind: "other", text: line, href: null, pr: null };
}
