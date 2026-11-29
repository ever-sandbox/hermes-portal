import "server-only";
import { cookies, headers } from "next/headers";
import { readAuthConfig, type AuthConfig } from "@/lib/auth/config";
import { CSRF_COOKIE, CSRF_FIELD, sameToken } from "@/lib/auth/csrf";
import {
  SESSION_COOKIE,
  SESSION_TTL_S,
  STATE_COOKIE,
  STATE_TTL_S,
  readSession,
  newState,
  readState,
  safeBack,
  seal,
  sessionKey,
  type Session,
} from "@/lib/auth/session";
import { authorizeUrl, exchangeCode } from "@/lib/github/oauth";

/** Login com GitHub, sessão cifrada e CSRF. Usado pelas rotas `/auth/*` e pelas Server Actions. */

let cached: AuthConfig | null = null;
export function authConfig(): AuthConfig {
  cached ??= readAuthConfig(process.env);
  return cached;
}

async function cookieOptions(maxAge: number) {
  const proto = (await headers()).get("x-forwarded-proto") ?? "http";
  return { httpOnly: true, sameSite: "lax" as const, secure: proto === "https", path: "/", maxAge };
}

/** Quem entrou com GitHub (o token nunca vai para o navegador). */
export async function currentSession(): Promise<Session | null> {
  const oauth = authConfig().oauth;
  if (!oauth) return null;
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  return readSession(value, sessionKey(oauth.sessionSecret, "session"));
}

/** Token anti-CSRF do cookie (o middleware garante que existe). */
export async function csrfToken(): Promise<string> {
  return (await cookies()).get(CSRF_COOKIE)?.value ?? "";
}

/** O formulário trouxe o mesmo token do cookie? */
export async function checkCsrf(form: FormData): Promise<boolean> {
  const sent = form.get(CSRF_FIELD);
  return sameToken(typeof sent === "string" ? sent : null, await csrfToken());
}

/** Começa o login: guarda o `state` cifrado num cookie e devolve a URL do GitHub. */
export async function beginLogin(back: string | null): Promise<string | null> {
  const oauth = authConfig().oauth;
  if (!oauth) return null;
  const state = newState();
  const exp = Math.floor(Date.now() / 1000) + STATE_TTL_S;
  const value = seal(
    { state, back: safeBack(back), exp },
    sessionKey(oauth.sessionSecret, "state"),
  );
  (await cookies()).set(STATE_COOKIE, value, await cookieOptions(STATE_TTL_S));
  return authorizeUrl(oauth.clientId, state);
}

/** Volta do GitHub: confere o `state`, troca o `code` e grava a sessão. Devolve para onde ir. */
export async function completeLogin(
  code: string | null,
  state: string | null,
): Promise<{ back: string; error: string | null }> {
  const oauth = authConfig().oauth;
  const jar = await cookies();
  const saved = oauth
    ? readState(jar.get(STATE_COOKIE)?.value, sessionKey(oauth.sessionSecret, "state"))
    : null;
  jar.delete(STATE_COOKIE);
  if (!oauth || !saved || !code || !sameToken(state, saved.state)) {
    return { back: saved?.back ?? "/", error: "login" };
  }
  const user = await exchangeCode(oauth.clientId, oauth.clientSecret, code).catch(() => null);
  if (!user) return { back: saved.back, error: "login" };
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_S;
  const value = seal({ ...user, exp }, sessionKey(oauth.sessionSecret, "session"));
  jar.set(SESSION_COOKIE, value, await cookieOptions(SESSION_TTL_S));
  return { back: saved.back, error: null };
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
