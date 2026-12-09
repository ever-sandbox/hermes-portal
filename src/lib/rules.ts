/**
 * Nome curto das regras e dos gates, copiado do engine (`contracts/hermes-rules.json`), e o link
 * de cada regra no catálogo da documentação (`<docs>/referencia/regras/#tbd001`).
 */
import rules from "../../contracts/hermes-rules.json";
import type { Gate } from "@/lib/contracts";

const RULE_TITLE: Readonly<Record<string, string>> = rules.rule_title;
const GATE_LABEL: Readonly<Record<string, string>> = rules.gate_label;

/** Variável com a URL https da documentação do Hermes da org. */
export const DOCS_URL_ENV = "HERMES_PORTAL_DOCS_URL";

/** Nome curto da regra (`branch longa`), ou `null` se o engine não tiver nome para ela. */
export function ruleTitle(id: string): string | null {
  return RULE_TITLE[id] ?? null;
}

/** `TBD001 · branch longa` (só o ID, se a regra não tiver nome). */
export function ruleLabel(id: string): string {
  const title = ruleTitle(id);
  return title ? `${id} · ${title}` : id;
}

/** Rótulo do gate em português, como no job e no comentário do PR (`Segredos`). */
export function gateLabel(gate: Gate | string): string {
  return GATE_LABEL[gate] ?? gate;
}

/** URL da documentação (sem `/` no fim), ou `null` se não configurada ou se não for https. */
export function docsUrl(env: Record<string, string | undefined> = process.env): string | null {
  const raw = env[DOCS_URL_ENV]?.trim();
  if (!raw || !/^https:\/\/\S+$/.test(raw)) return null;
  return raw.replace(/\/+$/, "");
}

/** Link de uma página da documentação (`guias/ler-portal/`), ou `null` sem documentação. */
export function docsLink(path: string, env?: Record<string, string | undefined>): string | null {
  const base = docsUrl(env);
  return base ? `${base}/${path.replace(/^\/+/, "")}` : null;
}

/** Link da regra no catálogo (`#tbd001`), ou `null` sem documentação. */
export function ruleUrl(id: string, env?: Record<string, string | undefined>): string | null {
  return docsLink(`${rules.rules_page}#${id.toLowerCase()}`, env);
}
