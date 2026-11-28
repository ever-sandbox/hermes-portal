import { parse } from "yaml";

const SHELL_LOGIC = /&&|\|\||[|;`]|\$\(|\b(if|then|for|while|case|do)\b/;

interface Workflow {
  jobs?: Record<string, { steps?: Array<{ run?: unknown }> }>;
}

/** Cada `run:` é uma única chamada: sem encadeamento, pipes, controle de fluxo ou multilinha. */
export function checkWorkflow(name: string, text: string): string[] {
  const workflow = (parse(text) ?? {}) as Workflow;
  return Object.entries(workflow.jobs ?? {}).flatMap(([job, spec]) =>
    (spec.steps ?? []).flatMap((step, index) => {
      if (step.run === undefined) return [];
      const command = String(step.run);
      const bad = command.trim().includes("\n") || SHELL_LOGIC.test(command);
      return bad ? [`${name}:${job}.steps[${index}]: lógica em run:; mova para um script npm`] : [];
    }),
  );
}
