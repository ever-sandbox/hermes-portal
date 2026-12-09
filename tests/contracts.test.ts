import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { CONTRACTS, renderContract } from "../scripts/contracts";
import { ENGINE_TAG } from "@/lib/contracts";
import { validateReport } from "@/lib/contracts/validate";

describe("contrato hermes-report", () => {
  it("tipos gerados estão em dia com os schemas (rode npm run contracts:generate)", async () => {
    for (const contract of CONTRACTS) {
      const current = await readFile(contract.generated, "utf-8");
      expect(current, contract.generated).toBe(await renderContract(contract));
    }
  });

  it("a nota de origem do schema cita a mesma tag do engine", async () => {
    const note = await readFile("contracts/README.md", "utf-8");
    expect(note).toContain(ENGINE_TAG);
  });

  it("rejeita relatório fora do contrato com erro legível", () => {
    const result = validateReport({ schema: "hermes-report/v1", verdict: "talvez" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toMatch(/must/);
  });
});
