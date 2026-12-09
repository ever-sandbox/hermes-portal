/**
 * Veredito do check agregado `Hermes CI`. Um job pulado conta como aprovado para um required
 * check do GitHub; por isso o agregador falha a menos que TODOS os jobs tenham `success`.
 */
export type Needs = Record<string, { result?: string } | undefined>;

export function verdictFailures(needs: Needs): string[] {
  const entries = Object.entries(needs);
  if (entries.length === 0) return ["(nenhum job exigido: configuração inválida)"];
  return entries
    .filter(([, job]) => job?.result !== "success")
    .map(([name, job]) => `${name}: ${job?.result ?? "ausente"}`)
    .sort();
}

/**
 * No PR, o veredito verde também vira o commit status `Hermes CI` no head do PR: é o que a
 * auditoria do quebra-vidro do engine (ADR 0036) lê. Sem ele, todo merge do portal pareceria ter
 * entrado sem o Hermes CI. `null` fora de PR (sem `HERMES_CI_STATUS_SHA`) ou sem token.
 */
export function statusRequest(
  env: Record<string, string | undefined>,
): { url: string; init: RequestInit } | null {
  const sha = env.HERMES_CI_STATUS_SHA;
  const repo = env.GITHUB_REPOSITORY;
  const token = env.GITHUB_TOKEN;
  const api = env.GITHUB_API_URL || "https://api.github.com";
  if (!sha || !repo || !token || !api.startsWith("https://")) return null;
  return {
    url: `${api}/repos/${repo}/statuses/${sha}`,
    init: {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
      body: JSON.stringify({
        state: "success",
        context: "Hermes CI",
        description: "todos os jobs passaram",
      }),
    },
  };
}
