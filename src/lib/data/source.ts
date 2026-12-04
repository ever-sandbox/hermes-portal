import "server-only";
import { join } from "node:path";
import { FixtureSource } from "@/lib/fixtures/fixture-source";
import { readGitHubConfig } from "@/lib/github/config";
import { GitHubSource } from "@/lib/github/github-source";
import { processState } from "@/lib/process-state";
import type { ReportSource } from "./types";

/**
 * Fonte SEM controle de acesso. Só a camada de dados pode usar; o resto do portal usa
 * `viewerSource()` de `@/lib/data` (o ESLint barra este import fora daqui).
 */

/** Escolhe a fonte por `HERMES_PORTAL_SOURCE` (`fixtures`, o padrão, ou `github`). */
export function createReportSource(env: NodeJS.ProcessEnv): ReportSource {
  const kind = env.HERMES_PORTAL_SOURCE?.trim() || "fixtures";
  if (kind === "github") return new GitHubSource(readGitHubConfig(env));
  if (kind === "fixtures") {
    return new FixtureSource(
      env.HERMES_PORTAL_FIXTURES_DIR || join(process.cwd(), "fixtures"),
      env.HERMES_PORTAL_POLICIES_DIR?.trim() || null,
    );
  }
  throw new Error(`HERMES_PORTAL_SOURCE inválido (${kind}): use "fixtures" ou "github".`);
}

/** Uma fonte por processo, para o cache de artefatos valer entre requisições. */
export function unscopedSource(): ReportSource {
  return processState("source", () => createReportSource(process.env));
}
