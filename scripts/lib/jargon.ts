/**
 * Jargão interno do engine e da configuração que não pode aparecer como texto de interface
 * (revisão de UX, UX-P0-04). Só olha o que o dev lê: texto de JSX e strings com espaço (frases)
 * em `src/`. Nome de campo citado de propósito vai marcado como código: `<code>…</code>` no JSX
 * ou entre crases dentro da string ("ajuste `modo_dev.expira`").
 */
export const JARGON: ReadonlyArray<{ term: string; pattern: RegExp; use: string }> = [
  { term: "--why", pattern: /--why\b/i, use: "o que mudou e o que depende disso" },
  { term: "hermes promote", pattern: /hermes promote/i, use: "o que o Hermes fez" },
  { term: "wave", pattern: /\bwaves?\b/i, use: "onda (grupo de targets do plano)" },
  { term: "overlay", pattern: /\boverlays?\b/i, use: "repositório de implantação" },
  { term: "promove_de", pattern: /promove_de/i, use: "vem de" },
  { term: "modo_dev", pattern: /modo_dev/i, use: "modo desenvolvimento" },
  // Termos oficiais (hermes-docs, tools/termos.json, "proibidos"): o portal fala como a documentação.
  { term: "alvo", pattern: /\balvos?\b/i, use: "target" },
  { term: "trilha", pattern: /\btrilhas?\b/i, use: "caminho até produção" },
  { term: "isenção", pattern: /\bisenç(ão|ões)\b/i, use: "waiver" },
  { term: "pós-morte", pattern: /\bpós-morte\b/i, use: "pós-mortem" },
  {
    term: "o autor não conta",
    pattern: /o autor não conta|nunca o autor|que não seja o autor/i,
    use: "exceto quem abriu o PR",
  },
];

/** Arquivos de interface verificados. */
export function isUiSource(path: string): boolean {
  return /^src\/(app|features|components)\/.*\.tsx?$/.test(path);
}

function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

/** Trechos que o dev lê: texto entre tags JSX e strings que parecem frase (têm espaço). */
export function visibleTexts(source: string, jsxFile = true): string[] {
  const text = stripComments(source).replace(/<code>[\s\S]*?<\/code>/g, "");
  const jsx = jsxFile
    ? [...text.matchAll(/[>}]([^<>{}()=;]*[A-Za-zÀ-ú][^<>{}()=;]*)[<{]/g)].map((m) => m[1] ?? "")
    : [];
  const strings = [...text.matchAll(/"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)]
    .map((m) => m[1] ?? m[2] ?? "")
    .filter((s) => /\s/.test(s));
  // Nome de campo citado entre crases dentro da string é código, não texto corrido.
  // Interpolações (`${x}`) são código; nome de campo entre crases ou aspas simples também.
  return [...jsx, ...strings].map((s) =>
    s.replace(/\$\{[^}]*\}/g, "").replace(/\\?`[^`\s]*\\?`|'[^'\s]*'/g, ""),
  );
}

export interface JargonHit {
  file: string;
  term: string;
  use: string;
  excerpt: string;
}

export function findJargon(files: ReadonlyArray<{ path: string; text: string }>): JargonHit[] {
  return files
    .filter(({ path }) => isUiSource(path))
    .flatMap(({ path, text }) =>
      visibleTexts(text, path.endsWith(".tsx")).flatMap((excerpt) =>
        JARGON.filter(({ pattern }) => pattern.test(excerpt)).map(({ term, use }) => ({
          file: path,
          term,
          use,
          excerpt: excerpt.trim().slice(0, 80),
        })),
      ),
    );
}
