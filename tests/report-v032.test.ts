import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { validateReport } from "@/lib/contracts/validate";
import { healthFromVerdict } from "@/features/monorepos/health";
import { CHECK_STATUS_LABEL, checkStatusTone } from "@/lib/labels";
import { GATE_DESCRIPTION, expectedEnforcement, summarizeGate } from "@/lib/security";

const INF001 = {
  rule_id: "INF001",
  severity: "block",
  finding_class: "infrastructure",
  message: "infraestrutura: Dagger não pôde rodar",
  fix: "Reexecute o job.",
  location: null,
  waivable: false,
};

async function base(): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile("fixtures/estoque/runs/7001.json", "utf-8"));
}

describe("relatório v0.32 (gate build, INF001, veredito error)", () => {
  it("execução abortada por infraestrutura é válida e aparece como erro", async () => {
    const result = validateReport({
      ...(await base()),
      engine: { version: "0.32.0", ref: "hermes/v0.32.0" },
      plan: { hash: "indisponivel", targets: [], waves: [] },
      verdict: "error",
      gates: [],
      artifacts: [],
      findings: [INF001],
    });
    expect(result).toMatchObject({ ok: true });
    if (!result.ok) return;
    expect(healthFromVerdict(result.report.verdict)).toBe("degraded");
    expect(CHECK_STATUS_LABEL[result.report.verdict]).toBe("erro");
    expect(checkStatusTone("error")).toBe("bad");
  });

  it("gate build com erro de infraestrutura entra no resumo", async () => {
    const result = validateReport({
      ...(await base()),
      verdict: "error",
      gates: [
        {
          gate: "build",
          target: "estoque-api",
          enforcement: "block",
          status: "error",
          findings: [INF001],
        },
      ],
    });
    expect(result).toMatchObject({ ok: true });
    if (!result.ok) return;
    const summary = summarizeGate(result.report, "build");
    expect(summary.status).toBe("error");
    expect(summary.findings.map((f) => f.rule_id)).toEqual(["INF001"]);
    expect(expectedEnforcement("build", "wood")).toBe("block");
    expect(GATE_DESCRIPTION.build).toMatch(/imagem/);
  });
});
