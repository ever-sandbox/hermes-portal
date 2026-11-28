export const WARN_LINES = 300;
export const MAX_LINES = 500;

export interface SizeIssue {
  file: string;
  lines: number;
  blocking: boolean;
}

/** Código acima de 300 linhas avisa; acima de 500, falha. */
export function checkSizes(files: ReadonlyArray<{ path: string; text: string }>): SizeIssue[] {
  return files.flatMap(({ path, text }): SizeIssue[] => {
    const lines = text.split("\n").length;
    if (lines > MAX_LINES) return [{ file: path, lines, blocking: true }];
    if (lines > WARN_LINES) return [{ file: path, lines, blocking: false }];
    return [];
  });
}
