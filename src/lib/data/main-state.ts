/**
 * "main vermelha" (ADR 0035 do engine): o `Hermes CI` da ponta do branch padrão falhou. Mesma
 * regra do engine (`domain/trunk.py`, `main_state`): da ponta para trás, pelo primeiro pai, até
 * 10 commits; `pending` ou sem status é pulado; o primeiro estado decidido vale. Vermelha: o
 * culpado provável é o vermelho mais antigo da sequência atual.
 */

/** Commits olhados (igual ao engine). */
export const MAIN_LOOKBACK = 10;

export interface MainCommit {
  sha: string;
  /** Primeira linha da mensagem (`feat: x (#12)`). */
  subject: string;
  parents: string[];
}

/** Estado do status `Hermes CI` num commit e quando foi publicado. */
export interface CiStatus {
  state: string | null;
  at: string | null;
}

export interface MainRed {
  red: true;
  /** Commit culpado (o vermelho mais antigo da sequência atual). */
  since: string;
  culprit: string;
  /** Quando o `Hermes CI` do culpado ficou vermelho. */
  at: string | null;
}

/** `null` = não se sabe (nenhum estado decidido nos últimos commits, ou sem leitura). */
export type MainHealth = { red: false } | MainRed;

const DECIDED = new Set(["success", "failure", "error"]);

/** Da ponta, seguindo o primeiro pai dentro da lista (até `limit`). */
export function firstParentChain(commits: MainCommit[], limit = MAIN_LOOKBACK): MainCommit[] {
  const bySha = new Map(commits.map((c) => [c.sha, c]));
  const chain: MainCommit[] = [];
  let current = commits[0];
  while (current && chain.length < limit && !chain.includes(current)) {
    chain.push(current);
    const parent = current.parents[0];
    current = parent ? bySha.get(parent) : undefined;
  }
  return chain;
}

/**
 * Anda pela cadeia lendo o status só quando precisa: main verde custa uma leitura por commit
 * pendente até o primeiro decidido; vermelha lê até o primeiro verde (ou o fim da cadeia).
 */
export async function walkMain(
  chain: MainCommit[],
  statusOf: (sha: string) => Promise<CiStatus>,
): Promise<MainHealth | null> {
  let red: MainRed | null = null;
  for (const commit of chain) {
    const status = await statusOf(commit.sha);
    if (!status.state || !DECIDED.has(status.state)) continue;
    if (status.state === "success") return red ?? { red: false };
    red = { red: true, since: commit.sha, culprit: commit.subject, at: status.at };
  }
  return red;
}

/** O que a regra TBD003 faz com a main vermelha, conforme o modo (`block`, `warn` ou não se sabe). */
export function mainRedRule(mode: string | null): string {
  if (mode === "block") return "Enquanto a main estiver vermelha, só entram PRs fix/revert.";
  if (mode === "warn")
    return "Por enquanto só avisa: PR que não é fix/revert recebe um alerta até a main voltar a ficar verde.";
  return "PR que não é fix/revert recebe alerta (ou é barrado, conforme a org) até a main voltar a ficar verde.";
}

/** Textos da faixa: desde quando, o culpado e o comando para destravar. */
export function mainRedText(red: MainRed): { sha7: string; culprit: string; fix: string } {
  const sha7 = red.since.slice(0, 7);
  return { sha7, culprit: red.culprit, fix: `git revert ${sha7}` };
}
