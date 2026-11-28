/** npm run guard:size — arquivos de código pequenos (aviso > 300, falha > 500 linhas). */
import { readText, trackedFiles } from "./lib/files";
import { checkSizes, MAX_LINES } from "./lib/size";

const code = trackedFiles().filter((path) => /\.(ts|tsx|css|mjs)$/.test(path));
const issues = checkSizes(code.map((path) => ({ path, text: readText(path) })));
for (const issue of issues) {
  const level = issue.blocking ? "ERRO" : "AVISO";
  process.stdout.write(
    `${level} ${issue.file}: ${issue.lines} linhas (máx. ${MAX_LINES}); divida\n`,
  );
}
process.exit(issues.some((issue) => issue.blocking) ? 1 : 0);
