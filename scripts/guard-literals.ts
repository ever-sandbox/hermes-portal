/** npm run guard:literals — nenhum termo proibido em arquivo versionado. */
import { existsSync } from "node:fs";
import { FORBIDDEN_FILE, findLiterals, isLiteralExempt, parseTerms } from "./lib/literals";
import { readText, trackedFiles } from "./lib/files";

const raw = [
  process.env.HERMES_FORBIDDEN_LITERALS ?? "",
  existsSync(FORBIDDEN_FILE) ? readText(FORBIDDEN_FILE) : "",
];
const terms = parseTerms(raw.join("\n"));

if (terms.length === 0) {
  // No CI, rodar sem termos seria um gate que passa calado: falha.
  const blocking = Boolean(process.env.CI);
  process.stdout.write(`${blocking ? "ERRO" : "AVISO"} HERMES_FORBIDDEN_LITERALS vazio\n`);
  process.exit(blocking ? 1 : 0);
}

const files = trackedFiles()
  .filter((path) => !isLiteralExempt(path))
  .map((path) => ({ path, text: readText(path) }));
const hits = findLiterals(files, terms);
for (const hit of hits) process.stdout.write(`ERRO ${hit.file}: contém termo proibido\n`);
process.stdout.write(`${files.length} arquivos verificados, ${hits.length} com termo proibido\n`);
process.exit(hits.length > 0 ? 1 : 0);
