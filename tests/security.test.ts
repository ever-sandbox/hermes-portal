import { describe, expect, it } from "vitest";
import { formatDay } from "@/features/security/DevMode";
import { FixtureSource } from "@/lib/fixtures/fixture-source";
import { artifactUrls } from "@/lib/github/mappers";
import {
  devModeFindings,
  expectedEnforcement,
  SECURITY_MATRIX,
  securityLevelSummary,
  summarizeGate,
} from "@/lib/security";
import { gateLabel } from "@/lib/rules";

const source = new FixtureSource("fixtures");

describe("níveis de segurança", () => {
  it("segue a matriz do engine e cada nível só endurece", () => {
    expect(expectedEnforcement("vulnerability", "bronze")).toBe("off");
    expect(expectedEnforcement("vulnerability", "silver")).toBe("block");
    expect(expectedEnforcement("sca", "bronze")).toBe("observe");
    expect(expectedEnforcement("sbom", "silver")).toBe("observe");
    expect(expectedEnforcement("sbom", "gold")).toBe("block");
    const rank = { off: 0, observe: 1, warn: 2, block: 3 } as const;
    for (const row of Object.values(SECURITY_MATRIX)) {
      const ranks = row.map((e) => rank[e]);
      expect([...ranks].sort()).toEqual(ranks);
    }
  });
});

describe("gates da cadeia de suprimentos", () => {
  it("resume o pior resultado por gate e junta os achados", async () => {
    const run = await source.getRun("frota", "5103");
    const vulnerability = summarizeGate(run!.report, "vulnerability");
    expect(vulnerability).toMatchObject({ status: "failed", enforcement: "block" });
    expect(vulnerability.targets).toEqual(["rastreio-api", "roteirizador", "app-motorista"]);
    expect(vulnerability.findings.map((f) => f.rule_id)).toEqual(["VUL001"]);
    expect(summarizeGate(run!.report, "sbom").status).toBe("passed");
    expect(summarizeGate(run!.report, "sast").status).toBe("passed");
    const old = await source.getRun("frota", "5101");
    expect(summarizeGate(old!.report, "sca").status).toBeNull();
  });

  it("acha os avisos do modo dev e o link do SBOM", async () => {
    const run = await source.getRun("frota", "5103");
    expect(devModeFindings(run!.report).map((f) => f.rule_id)).toEqual(["DEV001"]);
    expect(run?.sbomUrl).toMatch(/artifacts\/9103$/);
    expect((await source.getRun("frota", "5102"))?.sbomUrl).toBeNull();
    const urls = artifactUrls("acme/x", [
      { id: 2, expired: false, workflow_run: { id: 10 } },
      { id: 1, expired: false, workflow_run: { id: 10 } },
      { id: 3, expired: true, workflow_run: { id: 11 } },
      { id: 4, expired: false, workflow_run: null },
    ]);
    expect([...urls]).toEqual([["10", "https://github.com/acme/x/actions/runs/10/artifacts/2"]]);
  });

  it("formata a validade do modo dev", () => {
    expect(formatDay("2026-12-31")).toBe("31/12/2026");
    expect(formatDay("x")).toBe("x");
  });
});

describe("selo do nível de segurança (UX-P2-04)", () => {
  it("diz a posição do nível e o que bloqueia ou fica em observação", () => {
    const silver = securityLevelSummary("silver", gateLabel);
    expect(silver).toMatch(/^Nível 3 de 4 \(wood → bronze → silver → gold\)\./);
    expect(silver).toContain("Vulnerabilidades");
    expect(silver).toMatch(/Em observação: .*SBOM/);
    expect(securityLevelSummary("gold", gateLabel)).not.toContain("Em observação");
  });
});
