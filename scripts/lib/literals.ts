/**
 * Termos proibidos (nomes de empresa, org interna etc.) nunca ficam no repo: vêm do secret
 * `HERMES_FORBIDDEN_LITERALS` (vírgula ou quebra de linha) e/ou do arquivo local ignorado
 * `.hermes-forbidden`.
 */
export const FORBIDDEN_FILE = ".hermes-forbidden";

export function parseTerms(raw: string): string[] {
  const terms = raw
    .split(/[,\n]/)
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(terms)].sort();
}

export interface LiteralHit {
  file: string;
  count: number;
}

/** Arquivos que contêm algum termo; o termo em si nunca é impresso. */
export function findLiterals(
  files: ReadonlyArray<{ path: string; text: string }>,
  terms: readonly string[],
): LiteralHit[] {
  return files.flatMap(({ path, text }) => {
    const lower = text.toLowerCase();
    const count = terms.filter((term) => lower.includes(term)).length;
    return count > 0 ? [{ file: path, count }] : [];
  });
}
