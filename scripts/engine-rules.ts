/**
 * npm run contracts:rules -- <caminho do hermes-engine> <tag>
 *
 * Copia da tag do engine o nome curto de cada regra (`domain/rule_titles.py`, `RULE_TITLE`) e
 * o rótulo de cada gate (`domain/gate_jobs.py`, `GATE_LABEL`) para `contracts/hermes-rules.json`.
 * Lê da tag (git show), nunca da cópia de trabalho, como os schemas.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const [engine, tag] = process.argv.slice(2);
if (!engine || !tag) {
  process.stderr.write("uso: npm run contracts:rules -- <hermes-engine> <tag>\n");
  process.exit(2);
}

const show = (path: string) =>
  execFileSync("git", ["-C", engine, "show", `${tag}:${path}`], { encoding: "utf-8" });

/** Corpo do dicionário `NAME: Mapping[...] = { ... }` de um módulo Python. */
function block(source: string, name: string): string {
  const start = source.indexOf(`${name}: Mapping`);
  if (start < 0) throw new Error(`${name} não encontrado`);
  return source.slice(start, source.indexOf("\n}", start));
}

function pairs(body: string, pattern: RegExp): Record<string, string> {
  return Object.fromEntries([...body.matchAll(pattern)].map((m) => [m[1], m[2]]));
}

const rules = pairs(
  block(show("src/hermes/domain/rule_titles.py"), "RULE_TITLE"),
  /"([A-Z]{2,4}\d{3})":\s*"([^"]+)"/g,
);
const gates = pairs(
  block(show("src/hermes/domain/gate_jobs.py"), "GATE_LABEL"),
  /Gate\.([A-Z_]+):\s*"([^"]+)"/g,
);
const out = {
  $comment: "GERADO por npm run contracts:rules a partir do hermes-engine. Não edite à mão.",
  engine_tag: tag,
  rules_page: "referencia/regras/",
  rule_title: rules,
  gate_label: Object.fromEntries(Object.entries(gates).map(([k, v]) => [k.toLowerCase(), v])),
};
writeFileSync(
  join(process.cwd(), "contracts", "hermes-rules.json"),
  JSON.stringify(out, null, 2) + "\n",
);
process.stdout.write(
  `contracts/hermes-rules.json: ${Object.keys(rules).length} regras, ${Object.keys(gates).length} gates\n`,
);
