import "server-only";
import { readGitHubConfig } from "@/lib/github/config";
import { TtlCache } from "@/lib/github/cache";
import { githubClient } from "@/lib/github/client";
import { processState } from "@/lib/process-state";
import { checkStartup } from "./startup";
import { unscopedSource } from "./source";

const READY_TTL_MS = 30_000;

/** O token de leitura serve? Só um 401 derruba: falha de rede vira aviso na página, não queda. */
async function tokenAccepted(): Promise<boolean> {
  try {
    await githubClient(readGitHubConfig(process.env).token, "read").rest.rateLimit.get();
    return true;
  } catch (error) {
    return (error as { status?: number }).status !== 401;
  }
}

/** Pronto para atender: configuração válida e token aceito. Cache de 30 s (a rota é pública). */
export function isReady(): Promise<boolean> {
  return processState("ready", () => new TtlCache<boolean>(READY_TTL_MS)).get("ready", async () => {
    if (checkStartup(process.env).errors.length > 0) return false;
    return unscopedSource().kind === "fixtures" || tokenAccepted();
  });
}
