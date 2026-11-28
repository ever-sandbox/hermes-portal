/** npm run guard:brand — nenhuma identidade corporativa (fontes, mídia, pacotes) no repo. */
import { brandViolations } from "./lib/brand-guard";
import { trackedFiles } from "./lib/files";

const violations = brandViolations(trackedFiles());
for (const violation of violations) process.stdout.write(`ERRO ${violation}\n`);
process.stdout.write(`guard:brand: ${violations.length} problema(s)\n`);
process.exit(violations.length > 0 ? 1 : 0);
