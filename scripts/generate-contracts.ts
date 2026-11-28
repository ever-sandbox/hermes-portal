/**
 * npm run contracts:generate   gera src/lib/contracts/generated/hermes-report.ts
 * npm run contracts:check      falha se o arquivo gerado estiver desatualizado
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, relative } from "node:path";
import { GENERATED_PATH, ROOT, renderContracts } from "./contracts";

async function main(): Promise<number> {
  const expected = await renderContracts();
  const target = relative(ROOT, GENERATED_PATH);
  if (process.argv.includes("--check")) {
    const current = await readFile(GENERATED_PATH, "utf-8").catch(() => "");
    if (current !== expected) {
      process.stdout.write(`ERRO ${target} desatualizado; rode npm run contracts:generate\n`);
      return 1;
    }
    process.stdout.write(`${target} em dia\n`);
    return 0;
  }
  await mkdir(dirname(GENERATED_PATH), { recursive: true });
  await writeFile(GENERATED_PATH, expected, "utf-8");
  process.stdout.write(`${target} gerado\n`);
  return 0;
}

main().then((code) => process.exit(code));
