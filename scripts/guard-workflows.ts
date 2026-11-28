/** npm run guard:workflows — `run:` dos workflows é sempre uma única chamada. */
import { readText, trackedFiles } from "./lib/files";
import { checkWorkflow } from "./lib/workflows";

const workflows = trackedFiles().filter((path) => /^\.github\/workflows\/.*\.ya?ml$/.test(path));
const errors = workflows.flatMap((path) => checkWorkflow(path, readText(path)));
for (const error of errors) process.stdout.write(`ERRO ${error}\n`);
process.stdout.write(`${workflows.length} workflow(s) verificados\n`);
process.exit(errors.length > 0 ? 1 : 0);
