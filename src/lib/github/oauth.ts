import "server-only";
import type { LoginApp } from "@/lib/auth/config";
import { githubClient } from "./client";

/**
 * Login com GitHub (web flow). Preferência: GitHub App, cujo token vale a interseção entre as
 * permissões do app e as da pessoa, e vence em 8 h. OAuth App também funciona, mas só com o
 * escopo `repo` inteiro. O token fica só no servidor.
 */

const AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
const API_URL = "https://api.github.com";
const TIMEOUT_MS = 10_000;
/** OAuth App: o disparo de workflow exige `repo`. GitHub App não usa escopo. */
export const OAUTH_SCOPE = "repo";

export interface OAuthClient {
  clientId: string;
  clientSecret: string;
  app: LoginApp;
}

export interface GitHubUser {
  token: string;
  login: string;
  avatar: string;
  /** Validade do token em segundos (GitHub App); `null` = não vence. */
  expiresIn: number | null;
}

/** URL de autorização; o callback é o registrado no app (`<portal>/auth/callback`). */
export function authorizeUrl(
  client: Pick<OAuthClient, "clientId" | "app">,
  state: string,
  chooseAccount = false,
): string {
  const query = new URLSearchParams({ client_id: client.clientId, state });
  if (client.app === "oauth-app") query.set("scope", OAUTH_SCOPE);
  if (chooseAccount) query.set("prompt", "select_account");
  return `${AUTHORIZE_URL}?${query}`;
}

/** Token de usuário de GitHub App é `ghu_`: o app errado não passa por configuração trocada. */
const rightKind = (token: string, app: LoginApp) =>
  app !== "github-app" || token.startsWith("ghu_");

/** Troca o `code` pelo token do usuário e descobre o login. `null` se o GitHub recusar. */
export async function exchangeCode(client: OAuthClient, code: string): Promise<GitHubUser | null> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: client.clientId,
      client_secret: client.clientSecret,
      code,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  const token = body.access_token;
  if (typeof token !== "string" || !token || !rightKind(token, client.app)) return null;
  const octokit = githubClient(token, "user");
  const { data } = await octokit.rest.users.getAuthenticated();
  const expiresIn = typeof body.expires_in === "number" ? body.expires_in : null;
  return { token, login: data.login, avatar: data.avatar_url, expiresIn };
}

/** Revoga o token da pessoa no GitHub (saída ou acesso negado). Lança se o GitHub não confirmar. */
export async function revokeToken(client: OAuthClient, token: string): Promise<void> {
  const basic = Buffer.from(`${client.clientId}:${client.clientSecret}`).toString("base64");
  const response = await fetch(`${API_URL}/applications/${client.clientId}/token`, {
    method: "DELETE",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/json",
      "User-Agent": "hermes-portal",
    },
    body: JSON.stringify({ access_token: token }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // 404/422: o token já não existe.
  if (!response.ok && response.status !== 404 && response.status !== 422) {
    throw new Error(`revogação recusada (HTTP ${response.status})`);
  }
}
