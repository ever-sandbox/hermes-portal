/**
 * npm run contracts:generate   gera src/lib/contracts/generated/*.ts
 * npm run contracts:check      falha se algum arquivo gerado estiver desatualizado
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, relative } from "node:path";
import { CONTRACTS, ROOT, renderContract, type Contract } from "./contracts";

async function one(contract: Contract, check: boolean): Promise<number> {
  const expected = await renderContract(contract);
  const target = relative(ROOT, contract.generated);
  if (check) {
    const current = await readFile(contract.generated, "utf-8").catch(() => "");
    if (current !== expected) {
      process.stdout.write(`ERRO ${target} desatualizado; rode npm run contracts:generate\n`);
      return 1;
    }
    process.stdout.write(`${target} em dia\n`);
    return 0;
  }
  await mkdir(dirname(contract.generated), { recursive: true });
  await writeFile(contract.generated, expected, "utf-8");
  process.stdout.write(`${target} gerado\n`);
  return 0;
}

async function main(): Promise<number> {
  const check = process.argv.includes("--check");
  let code = 0;
  for (const contract of CONTRACTS) code = Math.max(code, await one(contract, check));
  return code;
}

main().then((code) => process.exit(code));
