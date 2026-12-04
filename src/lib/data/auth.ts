import "server-only";
import { cookies, headers } from "next/headers";
import { readAuthConfig, type AuthConfig, type OAuthConfig } from "@/lib/auth/config";
import { CSRF_COOKIE, CSRF_FIELD, sameToken } from "@/lib/auth/csrf";
import { secureCookies } from "@/lib/auth/env";
import {
  SESSION_COOKIE,
  SESSION_TTL_S,
  STATE_COOKIE,
  STATE_TTL_S,
  endSession,
  newState,
  openSession,
  readState,
  safeBack,
  seal,
  sessionKey,
  type Session,
} from "@/lib/auth/session";
import { authorizeUrl, exchangeCode, revokeToken, type GitHubUser } from "@/lib/github/oauth";
import { errorFields, log } from "@/lib/log";

/** Login com GitHub, sessão cifrada e CSRF. Usado pelas rotas `/auth/*` e pelas Server Actions. */

let cached: AuthConfig | null = null;
export function authConfig(): AuthConfig {
  cached ??= readAuthConfig(process.env);
  return cached;
}

const nowS = () => Math.floor(Date.now() / 1000);

async function cookieOptions(maxAge: number) {
  const list = await headers();
  const secure = secureCookies(process.env, list.get("host"), list.get("x-forwarded-proto"));
  return { httpOnly: true, sameSite: "lax" as const, secure, path: "/", maxAge };
}

/** Quem entrou com GitHub (o token nunca vai para o navegador). */
export async function currentSession(): Promise<Session | null> {
  const oauth = authConfig().oauth;
  if (!oauth) return null;
  return openSession((await cookies()).get(SESSION_COOKIE)?.value, oauth);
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
export async function beginLogin(
  back: string | null,
  chooseAccount = false,
): Promise<string | null> {
  const oauth = authConfig().oauth;
  if (!oauth) return null;
  const state = newState();
  const exp = nowS() + STATE_TTL_S;
  const sealed = seal(
    { state, back: safeBack(back), exp },
    sessionKey(oauth.sessionSecret, "state"),
  );
  (await cookies()).set(STATE_COOKIE, sealed, await cookieOptions(STATE_TTL_S));
  return authorizeUrl(oauth, state, chooseAccount);
}

export type LoginResult = { back: string; error: null | "login" | "no-access" };

/** Revoga no GitHub; se falhar, registra (a sessão local já acabou de qualquer jeito). */
async function revoke(oauth: OAuthConfig, token: string, login: string): Promise<void> {
  try {
    await revokeToken(oauth, token);
  } catch (error) {
    log("warn", "auth.revoke_failed", { login, ...errorFields(error) });
  }
}

/** Entra só quem é da org/times; qualquer dúvida (erro na conferência) é "não entrou". */
async function admit(
  oauth: OAuthConfig,
  user: GitHubUser,
  mayEnter: (login: string) => Promise<boolean>,
): Promise<LoginResult["error"]> {
  let error: LoginResult["error"] = null;
  try {
    if (!(await mayEnter(user.login))) error = "no-access";
  } catch (failure) {
    log("error", "auth.check_failed", { login: user.login, ...errorFields(failure) });
    error = "login";
  }
  if (!error) return null;
  log("warn", "auth.denied", { login: user.login, reason: error });
  await revoke(oauth, user.token, user.login);
  return error;
}

async function startSession(oauth: OAuthConfig, user: GitHubUser): Promise<void> {
  const ttl = Math.min(SESSION_TTL_S, user.expiresIn ?? SESSION_TTL_S);
  const { login, token, avatar } = user;
  const session: Session = { login, token, avatar, exp: nowS() + ttl };
  const sealed = seal(session, sessionKey(oauth.sessionSecret, "session"));
  (await cookies()).set(SESSION_COOKIE, sealed, await cookieOptions(ttl));
  log("info", "auth.login", { login, app: oauth.app });
}

/** Confere e apaga o `state` guardado. */
async function takeState(oauth: OAuthConfig | null) {
  const jar = await cookies();
  const sealed = jar.get(STATE_COOKIE)?.value;
  jar.delete(STATE_COOKIE);
  return oauth ? readState(sealed, sessionKey(oauth.sessionSecret, "state")) : null;
}

/** Volta do GitHub: confere o `state`, troca o `code`, confere o acesso e grava a sessão. */
export async function completeLogin(
  code: string | null,
  state: string | null,
  mayEnter: (login: string) => Promise<boolean>,
): Promise<LoginResult> {
  const oauth = authConfig().oauth;
  const saved = await takeState(oauth);
  if (!oauth || !saved || !code || !sameToken(state, saved.state)) {
    return { back: saved?.back ?? "/", error: "login" };
  }
  const user = await exchangeCode(oauth, code).catch((error: unknown) => {
    log("warn", "auth.exchange_failed", errorFields(error));
    return null;
  });
  if (!user) return { back: saved.back, error: "login" };
  const error = await admit(oauth, user, mayEnter);
  if (error) return { back: saved.back, error };
  await startSession(oauth, user);
  return { back: saved.back, error: null };
}

/** Sai: encerra a sessão neste processo, apaga o cookie e revoga o token no GitHub. */
export async function signOut(): Promise<void> {
  const oauth = authConfig().oauth;
  const session = await currentSession();
  (await cookies()).delete(SESSION_COOKIE);
  if (!oauth || !session) return;
  endSession(session);
  await revoke(oauth, session.token, session.login);
  log("info", "auth.logout", { login: session.login });
}
