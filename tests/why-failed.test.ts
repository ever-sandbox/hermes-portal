import { describe, expect, it } from "vitest";
import { mainHealthOf } from "@/features/monorepos/summary";
import { failureReasons, runFailed } from "@/features/runs/why-failed";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");

describe("por que reprovou", () => {
  it("um item por achado bloqueante, com o gate em português e o target", async () => {
    const run = await source.getRun("frota", "5103");
    expect(runFailed(run!.report)).toBe(true);
    const reasons = failureReasons(run!.report);
    expect(reasons.length).toBeGreaterThan(0);
    expect(reasons[0]).toMatchObject({ where: "Vulnerabilidades · rastreio-api" });
    expect(reasons[0]?.finding?.rule_id).toBe("VUL001");
    expect(reasons.every((r) => !r.finding || r.finding.severity === "block")).toBe(true);
  });

  it("execução aprovada não tem motivo", async () => {
    const run = await source.getRun("frota", "5101");
    expect(runFailed(run!.report)).toBe(false);
    expect(failureReasons(run!.report)).toEqual([]);
  });
});

describe("saúde pela main", () => {
  it("main vermelha degrada; senão vale a última execução na main", () => {
    expect(mainHealthOf(null, { red: true, since: "a", culprit: "x", at: null })).toBe("degraded");
    expect(mainHealthOf(null, { red: false })).toBe("healthy");
    expect(mainHealthOf(null, null)).toBe("unknown");
  });
});
