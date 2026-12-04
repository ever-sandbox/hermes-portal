import { parse } from "yaml";
import {
  POLICY_LEVELS,
  POLICY_MODES,
  POLICY_SCOPES,
  POLICY_STATUSES,
  type CollectionInfo,
  type ComplianceReport,
  type ComplianceRule,
  type PolicyCatalog,
  type PolicyDomain,
  type PolicyFinding,
  type PolicyRule,
  type ReportOrigin,
} from "./policies";

/**
 * Leitura defensiva do catálogo (YAML) e do relatório (JSON) de políticas. Nunca lança: campo
 * ausente ou de tipo errado vira `null`; item sem `id` é descartado; o erro de sintaxe volta
 * como texto para a interface.
 */

export interface Parsed<T> {
  value: T | null;
  error: string | null;
}

type Dict = Record<string, unknown>;

const RULE_ID = /^GOV-[A-Z]+-[0-9]{3}$/;

function dict(value: unknown): Dict {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Dict) : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string | null {
  if (typeof value === "number") return String(value);
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function oneOf<T extends string>(options: readonly T[], value: unknown): T | null {
  return options.find((option) => option === value) ?? null;
}

function date(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return text(value);
}

function checkVersion(root: Dict, what: string): string | null {
  if (root.version === undefined || root.version === 1) return null;
  return `${what}: version ${String(root.version)} não suportada (o portal lê a version 1)`;
}

function rule(raw: Dict): PolicyRule | null {
  const id = text(raw.id);
  if (!id || !RULE_ID.test(id)) return null;
  const mode = dict(raw.modo);
  return {
    id,
    domain: text(raw.dominio) ?? id.split("-")[1] ?? "",
    title: text(raw.titulo) ?? id,
    level: oneOf(POLICY_LEVELS, raw.nivel),
    why: text(raw.porque),
    text: text(raw.texto),
    verification: text(raw.verificacao),
    scope: oneOf(POLICY_SCOPES, raw.escopo),
    mode: { current: oneOf(POLICY_MODES, mode.atual), target: oneOf(POLICY_MODES, mode.alvo) },
    check: text(raw.checagem),
  };
}

function domain(raw: Dict): PolicyDomain | null {
  const id = text(raw.id);
  return id ? { id, name: text(raw.nome) ?? id } : null;
}

const present = <T>(item: T | null): item is T => item !== null;

/** `catalogo.yml` (contrato §1). `parametros` é só do Rego e não é lido. */
export function parseCatalog(source: string): Parsed<PolicyCatalog> {
  let root: Dict;
  try {
    root = dict(parse(source));
  } catch (error) {
    return { value: null, error: `catalogo.yml inválido: ${(error as Error).message}` };
  }
  const versionError = checkVersion(root, "catalogo.yml");
  if (versionError) return { value: null, error: versionError };
  if (!Array.isArray(root.regras)) {
    return { value: null, error: "catalogo.yml sem a lista regras." };
  }
  const policy = dict(root.politica);
  const rules = root.regras.map((raw) => rule(dict(raw))).filter(present);
  const unique = [...new Map(rules.map((r) => [r.id, r])).values()];
  return {
    value: {
      policy: {
        code: text(policy.codigo),
        title: text(policy.titulo),
        version: text(policy.versao),
        date: date(policy.data),
      },
      domains: list(root.dominios)
        .map((raw) => domain(dict(raw)))
        .filter(present),
      rules: unique.sort((a, b) => a.id.localeCompare(b.id)),
    },
    error: null,
  };
}

function finding(raw: Dict): PolicyFinding | null {
  const target = text(raw.alvo);
  const message = text(raw.mensagem);
  const pending = raw.status === "a_verificar";
  return target || message ? { target: target ?? "—", message: message ?? "", pending } : null;
}

function complianceRule(raw: Dict): ComplianceRule | null {
  const id = text(raw.id);
  if (!id) return null;
  const status = oneOf(POLICY_STATUSES, raw.status);
  const findings = list(raw.achados)
    .map((item) => finding(dict(item)))
    .filter(present)
    .sort((a, b) => a.target.localeCompare(b.target));
  return {
    id,
    status: status ?? "a_verificar",
    reason: status ? text(raw.motivo) : `status desconhecido no relatório (${String(raw.status)})`,
    findings,
  };
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

/** `coleta`; presente mas ilegível conta como incompleta (nunca como completa). */
function collection(value: unknown): CollectionInfo | null {
  if (value === undefined || value === null) return null;
  const raw = dict(value);
  return {
    complete: raw.completa === true,
    reason: text(raw.motivo),
    collected: count(raw.repos_coletados),
    total: count(raw.repos_total),
  };
}

function origin(value: unknown): ReportOrigin | null {
  if (value === undefined || value === null) return null;
  const raw = dict(value);
  return {
    engine: text(dict(raw.engine).versao),
    rulesCommit: text(dict(raw.regras).commit),
    catalog: text(dict(raw.catalogo).sha256),
  };
}

/** `conformidade.json` (contrato §4). O `resumo` do arquivo é ignorado: o portal reconta. */
export function parseCompliance(source: string): Parsed<ComplianceReport> {
  let raw: unknown;
  try {
    raw = JSON.parse(source);
  } catch (error) {
    return { value: null, error: `conformidade.json inválido: ${(error as Error).message}` };
  }
  const root = dict(raw);
  const versionError = checkVersion(root, "conformidade.json");
  if (versionError) return { value: null, error: versionError };
  if (!Array.isArray(root.regras)) {
    return { value: null, error: "conformidade.json sem a lista regras." };
  }
  const policy = dict(root.politica);
  return {
    value: {
      generatedAt: text(root.gerado_em),
      validUntil: text(root.valido_ate),
      collection: collection(root.coleta),
      origin: origin(root.proveniencia),
      org: text(root.org),
      policy: { code: text(policy.codigo), version: text(policy.versao) },
      rules: root.regras.map((item) => complianceRule(dict(item))).filter(present),
    },
    error: null,
  };
}
