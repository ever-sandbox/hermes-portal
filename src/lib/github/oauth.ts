import "server-only";
import { Octokit } from "@octokit/rest";

/**
 * Login com GitHub (OAuth web flow). Funciona com OAuth App (escopo `repo`) ou com GitHub App
 * (permissão Actions: write; o escopo é ignorado). O token fica só no servidor.
 */

const AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
/** Para OAuth App: o disparo de workflow exige `repo`. GitHub App ignora. */
export const OAUTH_SCOPE = "repo";

/** URL de autorização; o callback é o registrado no app (`<portal>/auth/callback`). */
export function authorizeUrl(clientId: string, state: string): string {
  const query = new URLSearchParams({ client_id: clientId, state, scope: OAUTH_SCOPE });
  return `${AUTHORIZE_URL}?${query}`;
}

/** Troca o `code` pelo token do usuário e descobre o login. `null` se o GitHub recusar. */
export async function exchangeCode(
  clientId: string,
  clientSecret: string,
  code: string,
): Promise<{ token: string; login: string; avatar: string } | null> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code }),
    cache: "no-store",
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { access_token?: unknown };
  if (typeof body.access_token !== "string" || !body.access_token) return null;
  const octokit = new Octokit({ auth: body.access_token, userAgent: "hermes-portal" });
  const { data } = await octokit.rest.users.getAuthenticated();
  return { token: body.access_token, login: data.login, avatar: data.avatar_url };
}
