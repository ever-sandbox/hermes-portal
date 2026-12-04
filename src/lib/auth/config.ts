import { flag, isProduction, value, type Env } from "./env";
import { MIN_SECRET_LENGTH } from "./session";

/** `github-app` = token da pessoa com as permissões do app; `oauth-app` = escopo `repo` inteiro. */
export type LoginApp = "github-app" | "oauth-app";

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  sessionSecret: string;
  /** Segredo anterior, aceito só para ler sessões durante a rotação. */
  previousSecret: string | null;
  app: LoginApp;
}

/** Login com GitHub e token de disparo, lidos do ambiente do servidor. */
export interface AuthConfig {
  oauth: OAuthConfig | null;
  /** Sem login, o portal pode abrir? Só exemplos ou o escape explícito de desenvolvimento. */
  open: boolean;
  /** `HERMES_PORTAL_DISPATCH_TOKEN`: só desenvolvimento (Actions: write); nunca em produção. */
  dispatchToken: string | null;
  /** Configuração recusada e o motivo: com `errors`, o portal não sobe. */
  errors: string[];
  /** Configuração ignorada por segurança (vai para o log e a interface). */
  notice: string | null;
}

/** Escape de desenvolvimento: fonte `github` sem login. Proibido em produção. */
export const DEV_NO_AUTH_ENV = "HERMES_PORTAL_DEV_NO_AUTH";

const OAUTH_VARS = [
  "HERMES_PORTAL_OAUTH_CLIENT_ID",
  "HERMES_PORTAL_OAUTH_CLIENT_SECRET",
  "HERMES_PORTAL_SESSION_SECRET",
] as const;

/** Client ID de GitHub App começa com `Iv`; os demais são de OAuth App. */
export function loginApp(clientId: string): LoginApp {
  return /^Iv\d/.test(clientId) ? "github-app" : "oauth-app";
}

function secretProblems(current: string, previous: string | null): string[] {
  const short = (name: string) => `${name} precisa de ${MIN_SECRET_LENGTH}+ caracteres.`;
  const errors: string[] = [];
  if (current.length < MIN_SECRET_LENGTH) errors.push(short("HERMES_PORTAL_SESSION_SECRET"));
  if (previous && previous.length < MIN_SECRET_LENGTH) {
    errors.push(short("HERMES_PORTAL_SESSION_SECRET_PREVIOUS"));
  }
  return errors;
}

function readOAuth(env: Env): { oauth: OAuthConfig | null; errors: string[] } {
  const [clientId, clientSecret, sessionSecret] = OAUTH_VARS.map((name) => value(env[name]));
  if (!clientId && !clientSecret && !sessionSecret) return { oauth: null, errors: [] };
  if (!clientId || !clientSecret || !sessionSecret) {
    const missing = OAUTH_VARS.filter((name) => !value(env[name])).join(", ");
    return { oauth: null, errors: [`Login com GitHub incompleto: falta ${missing}.`] };
  }
  const previousSecret = value(env.HERMES_PORTAL_SESSION_SECRET_PREVIOUS);
  const errors = secretProblems(sessionSecret, previousSecret);
  const app = loginApp(clientId);
  if (app === "oauth-app" && flag(env.HERMES_PORTAL_REQUIRE_GITHUB_APP)) {
    errors.push(
      "HERMES_PORTAL_REQUIRE_GITHUB_APP=true, mas HERMES_PORTAL_OAUTH_CLIENT_ID não é de um GitHub App.",
    );
  }
  if (errors.length > 0) return { oauth: null, errors };
  return { oauth: { clientId, clientSecret, sessionSecret, previousSecret, app }, errors };
}

/** O portal pode abrir sem login? */
function readOpen(env: Env): { open: boolean; errors: string[] } {
  const source = value(env.HERMES_PORTAL_SOURCE) ?? "fixtures";
  const escape = flag(env[DEV_NO_AUTH_ENV]);
  if (escape && isProduction(env)) {
    return { open: false, errors: [`${DEV_NO_AUTH_ENV} é só de desenvolvimento: retire.`] };
  }
  if (source === "fixtures" || escape) return { open: true, errors: [] };
  return {
    open: false,
    errors: [`A fonte ${source} exige login com GitHub: defina ${OAUTH_VARS.join(", ")}.`],
  };
}

/** Token de disparo de desenvolvimento e, se recusado, o motivo. */
function readDispatch(env: Env): { token: string | null; notice: string | null } {
  const readToken = value(env.HERMES_PORTAL_TOKEN);
  const token = value(env.HERMES_PORTAL_DISPATCH_TOKEN);
  const reuse = flag(env.HERMES_PORTAL_DISPATCH_USES_READ_TOKEN);
  if (!token && !reuse) return { token: null, notice: null };
  if (isProduction(env)) {
    return {
      token: null,
      notice:
        "Token de disparo recusado: HERMES_PORTAL_DISPATCH_TOKEN e HERMES_PORTAL_DISPATCH_USES_READ_TOKEN são só de desenvolvimento.",
    };
  }
  // Opção explícita de desenvolvimento: o token de leitura também dispara (sem OAuth).
  if (!token) return { token: readToken, notice: null };
  // Sem a opção, o token de leitura nunca escreve: repetir o mesmo valor aqui não basta.
  if (token === readToken) {
    return {
      token: null,
      notice:
        "HERMES_PORTAL_DISPATCH_TOKEN ignorado: é o mesmo token de leitura (para usá-lo, defina HERMES_PORTAL_DISPATCH_USES_READ_TOKEN=true).",
    };
  }
  return { token, notice: null };
}

export function readAuthConfig(env: Env): AuthConfig {
  const { oauth, errors } = readOAuth(env);
  const dispatch = readDispatch(env);
  const access = readOpen(env);
  // Login presente (mesmo quebrado) nunca abre; escape proibido em produção vale sempre.
  const escapeInProduction = flag(env[DEV_NO_AUTH_ENV]) && isProduction(env);
  const wanted = oauth !== null || errors.length > 0;
  return {
    oauth,
    open: !wanted && access.open,
    dispatchToken: dispatch.token,
    errors: [...errors, ...(wanted && !escapeInProduction ? [] : access.errors)],
    notice: dispatch.notice,
  };
}
