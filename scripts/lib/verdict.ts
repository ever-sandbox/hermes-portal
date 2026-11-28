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
