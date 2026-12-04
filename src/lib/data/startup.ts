import "server-only";
import { readAuthConfig } from "@/lib/auth/config";
import { flag, isProduction, trustedProxies, value, type Env } from "@/lib/auth/env";
import { readGitHubConfig } from "@/lib/github/config";
import { log } from "@/lib/log";
import { createReportSource } from "./source";

/** Conferência da configuração na subida: com erro, o portal não abre. */
export interface StartupCheck {
  errors: string[];
  warnings: string[];
}

/** Os exemplos são fictícios; com pasta própria, sem org para conferir, não vão para produção. */
const FIXTURE_ONLY_DEV = [
  "HERMES_PORTAL_FIXTURES_DIR",
  "HERMES_PORTAL_POLICIES_DIR",
  "HERMES_PORTAL_DEV_ADMIN",
] as const;

function sourceErrors(env: NodeJS.ProcessEnv): string[] {
  try {
    const source = createReportSource(env);
    if (source.kind === "github") readGitHubConfig(env);
    if (source.kind !== "fixtures" || !isProduction(env)) return [];
    return FIXTURE_ONLY_DEV.filter((name) => value(env[name])).map(
      (name) => `${name} com a fonte fixtures é só de desenvolvimento: retire.`,
    );
  } catch (error) {
    return [(error as Error).message];
  }
}

function warningsFor(env: Env): string[] {
  const { oauth, open, notice } = readAuthConfig(env);
  const warnings = notice ? [notice] : [];
  if (open && env.HERMES_PORTAL_SOURCE?.trim() === "github") {
    warnings.push(
      "PORTAL SEM LOGIN (HERMES_PORTAL_DEV_NO_AUTH): qualquer um que alcance esta porta lê tudo o que o token do servidor lê.",
    );
  }
  if (oauth?.app === "oauth-app") {
    warnings.push(
      "Login com OAuth App: o token da pessoa tem o escopo repo inteiro e não vence. Prefira um GitHub App (Actions: write).",
    );
  }
  if (flag(env.HERMES_PORTAL_ALLOW_HTTP_LOCALHOST)) {
    warnings.push("Cookies sem Secure quando aberto por http em localhost.");
  }
  return warnings;
}

export function checkStartup(env: NodeJS.ProcessEnv): StartupCheck {
  const errors = [...readAuthConfig(env).errors, ...sourceErrors(env)];
  if (Number.isNaN(trustedProxies(env))) {
    errors.push("HERMES_PORTAL_TRUSTED_PROXIES inválido: use um número de 0 a 9.");
  }
  return { errors, warnings: warningsFor(env) };
}

/** Chamado uma vez na subida do servidor: com erro, encerra o processo (código 1). */
export function assertStartup(): void {
  const { errors, warnings } = checkStartup(process.env);
  for (const warning of warnings) log("warn", "startup.warning", { message: warning });
  if (errors.length === 0) return;
  for (const error of errors) log("error", "startup.refused", { message: error });
  process.exit(1);
}
