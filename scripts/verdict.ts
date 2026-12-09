/** NEEDS_JSON='${{ toJSON(needs) }}' npm run verdict */
import { statusRequest, verdictFailures, type Needs } from "./lib/verdict";

const failures = verdictFailures(JSON.parse(process.env.NEEDS_JSON || "{}") as Needs);
for (const failure of failures) process.stdout.write(`ERRO ${failure}\n`);
process.stdout.write(`Hermes CI: ${failures.length > 0 ? "reprovado" : "aprovado"}\n`);
if (failures.length > 0) process.exit(1);

// Falha ao publicar vira aviso: o ruleset continua usando o check run "Hermes CI".
const request = statusRequest(process.env);
if (request) {
  fetch(request.url, request.init)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    })
    .catch((error: unknown) => {
      process.stdout.write(`::warning::commit status Hermes CI não publicado: ${String(error)}\n`);
    });
}
