import { MIN_SECRET_LENGTH } from "./session";

/** Login com GitHub (OAuth web flow) e token de disparo, lidos do ambiente do servidor. */
export interface AuthConfig {
  oauth: { clientId: string; clientSecret: string; sessionSecret: string } | null;
  /** `HERMES_PORTAL_DISPATCH_TOKEN`: fallback de desenvolvimento (Actions: write). */
  dispatchToken: string | null;
  /** Configuração ignorada e o motivo (mostrado na interface). */
  notice: string | null;
}

const value = (raw: string | undefined) => raw?.trim() || null;

function readOAuth(env: NodeJS.ProcessEnv): { oauth: AuthConfig["oauth"]; notice: string | null } {
  const clientId = value(env.HERMES_PORTAL_OAUTH_CLIENT_ID);
  const clientSecret = value(env.HERMES_PORTAL_OAUTH_CLIENT_SECRET);
  const sessionSecret = value(env.HERMES_PORTAL_SESSION_SECRET);
  if (!clientId && !clientSecret && !sessionSecret) return { oauth: null, notice: null };
  if (!clientId || !clientSecret || !sessionSecret) {
    return {
      oauth: null,
      notice:
        "Login com GitHub desligado: defina HERMES_PORTAL_OAUTH_CLIENT_ID, HERMES_PORTAL_OAUTH_CLIENT_SECRET e HERMES_PORTAL_SESSION_SECRET.",
    };
  }
  if (sessionSecret.length < MIN_SECRET_LENGTH) {
    return {
      oauth: null,
      notice: `Login com GitHub desligado: HERMES_PORTAL_SESSION_SECRET precisa de ${MIN_SECRET_LENGTH}+ caracteres.`,
    };
  }
  return { oauth: { clientId, clientSecret, sessionSecret }, notice: null };
}

export function readAuthConfig(env: NodeJS.ProcessEnv): AuthConfig {
  const { oauth, notice } = readOAuth(env);
  const notices = notice ? [notice] : [];
  let dispatchToken = value(env.HERMES_PORTAL_DISPATCH_TOKEN);
  // O token de leitura nunca escreve: se alguém repetir o mesmo valor aqui, ele é ignorado.
  if (dispatchToken && dispatchToken === value(env.HERMES_PORTAL_TOKEN)) {
    dispatchToken = null;
    notices.push("HERMES_PORTAL_DISPATCH_TOKEN ignorado: é o mesmo token de leitura.");
  }
  return { oauth, dispatchToken, notice: notices.join(" ") || null };
}
