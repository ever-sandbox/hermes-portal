/**
 * Log estruturado: uma linha JSON por evento, sem segredos. Campos com nome de segredo somem e
 * valores com cara de token do GitHub são cobertos, mesmo dentro de mensagens de erro.
 */

type Level = "info" | "warn" | "error";
type Fields = Record<string, string | number | boolean | null | undefined | readonly string[]>;

const SECRET_FIELD = /token|secret|password|authorization|cookie|^code$|^state$/i;
const TOKEN_VALUE = /\b(?:gh[a-z]_[A-Za-z0-9_]+|github_pat_[A-Za-z0-9_]+)/g;
const MAX_TEXT = 500;

const redact = (value: string) => value.replace(TOKEN_VALUE, "[oculto]").slice(0, MAX_TEXT);

function clean(value: Fields[string]): unknown {
  if (typeof value === "string") return redact(value);
  return Array.isArray(value) ? value.map((item: string) => redact(item)) : value;
}

export function logLine(level: Level, event: string, fields: Fields = {}, at = new Date()): string {
  const safe = Object.entries(fields)
    .filter(([name]) => !SECRET_FIELD.test(name))
    .map(([name, value]) => [name, clean(value)]);
  return JSON.stringify({ ts: at.toISOString(), level, event, ...Object.fromEntries(safe) });
}

export function log(level: Level, event: string, fields: Fields = {}): void {
  console[level](logLine(level, event, fields));
}

/** Só a mensagem e o status de um erro: o objeto do Octokit carrega cabeçalhos da requisição. */
export function errorFields(error: unknown): Fields {
  const { message, status } = (error ?? {}) as { message?: unknown; status?: unknown };
  return {
    error: typeof message === "string" ? message : String(error),
    status: typeof status === "number" ? status : undefined,
  };
}
