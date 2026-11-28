/** NEEDS_JSON='${{ toJSON(needs) }}' npm run verdict */
import { verdictFailures, type Needs } from "./lib/verdict";

const failures = verdictFailures(JSON.parse(process.env.NEEDS_JSON || "{}") as Needs);
for (const failure of failures) process.stdout.write(`ERRO ${failure}\n`);
process.stdout.write(`Hermes CI: ${failures.length > 0 ? "reprovado" : "aprovado"}\n`);
process.exit(failures.length > 0 ? 1 : 0);
