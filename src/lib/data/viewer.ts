import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { PATH_HEADER, NO_ACCESS_PAGE, loginPage } from "@/lib/auth/paths";
import { endSession, safeBack, sessionId, type Session } from "@/lib/auth/session";
import { SessionRefusedError, canWrite, isMemberOfAny, readableRepos } from "@/lib/github/access";
import { TtlCache } from "@/lib/github/cache";
import { githubClient } from "@/lib/github/client";
import { readGitHubConfig } from "@/lib/github/config";
import { log } from "@/lib/log";
import { processState } from "@/lib/process-state";
import { authConfig, currentSession } from "./auth";
import { ScopedSource, type ReadableRepos } from "./scoped-source";
import { unscopedSource } from "./source";
import type { ReportSource } from "./types";

/**
 * Segunda barreira: toda leitura passa por aqui, mesmo que o middleware não tenha rodado. Confere
 * a sessão, a participação na org/times e, por repositório, o que a pessoa lê no GitHub.
 */

/** Curto: quem perde o acesso no GitHub perde no portal em até 1 min. */
const ACCESS_TTL_MS = 60_000;

const reposCache = () =>
  processState("access.repos", () => new TtlCache<Set<string>>(ACCESS_TTL_MS));
const writeCache = () => processState("access.write", () => new TtlCache<boolean>(ACCESS_TTL_MS));
const memberCache = () => processState("access.member", () => new TtlCache<boolean>(ACCESS_TTL_MS));

/** A pessoa pode entrar? Exemplos (dados fictícios) não têm org; `github` sempre confere. */
export async function mayEnter(login: string): Promise<boolean> {
  if (unscopedSource().kind === "fixtures") return true;
  const config = readGitHubConfig(process.env);
  return memberCache().get(login.toLowerCase(), () =>
    isMemberOfAny(githubClient(config.token, "read"), config.access, login),
  );
}

/** O que a pessoa lê. A chave tem o token (hash): sessões diferentes não dividem permissão. */
async function readableFor(session: Session): Promise<ReadableRepos> {
  if (unscopedSource().kind === "fixtures") return "all";
  const { orgRepo } = readGitHubConfig(process.env);
  const key = `${session.login.toLowerCase()}:${sessionId(session)}`;
  return reposCache().get(key, async () => {
    // A lista vem do hermes-org.yml (e da env); o filtro é o que o token da pessoa lê.
    const repos = (await unscopedSource().listMonorepos()).map((m) => m.repo);
    return readableRepos(session.token, [...new Set([...repos, orgRepo])]);
  });
}

async function toLogin(): Promise<never> {
  return redirect(loginPage(safeBack((await headers()).get(PATH_HEADER))));
}

/** Quem está no portal e a fonte que ela pode ver. Sem sessão ou acesso, redireciona. */
export const viewerSource = cache(async (): Promise<ReportSource> => {
  const config = authConfig();
  if (!config.oauth) {
    if (!config.open) throw new Error("portal fechado: configuração de acesso inválida");
    return unscopedSource();
  }
  const session = await currentSession();
  if (!session) return toLogin();
  let readable: ReadableRepos;
  try {
    if (!(await mayEnter(session.login))) redirect(NO_ACCESS_PAGE);
    readable = await readableFor(session);
  } catch (error) {
    if (!(error instanceof SessionRefusedError)) throw error;
    endSession(session);
    log("info", "auth.session_refused", { login: session.login });
    return toLogin();
  }
  return new ScopedSource(unscopedSource(), readable);
});

/** Quem entrou com GitHub e se escreve no repositório (`<owner>/<nome>`). */
export interface ViewerRole {
  login: string;
  canWrite: boolean;
}

/**
 * Para destacar o que espera a pessoa ("esperando você"). Sem login com GitHub, `null`: o portal
 * não sabe quem é. Uma falha da API vira "não escreve" (só tira o destaque).
 */
export const viewerRole = cache(async (repo: string): Promise<ViewerRole | null> => {
  if (!authConfig().oauth) return null;
  const session = await currentSession();
  if (!session) return null;
  if (unscopedSource().kind === "fixtures") return { login: session.login, canWrite: true };
  const key = `${session.login.toLowerCase()}:${sessionId(session)}:${repo.toLowerCase()}`;
  const writes = await writeCache()
    .get(key, () => canWrite(session.token, repo))
    .catch(() => false);
  return { login: session.login, canWrite: writes };
});
