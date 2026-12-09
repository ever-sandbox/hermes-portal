import { describe, expect, it } from "vitest";
import { versionOf, versionText } from "@/features/promotion/versions";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");

describe("imagem de migração do banco", () => {
  it("o relatório separa a imagem da aplicação da de migração (kind)", async () => {
    const run = await source.getRun("frota", "5101");
    const rastreio = (run!.report.artifacts ?? []).filter((a) => a.target === "rastreio-api");
    expect(rastreio.map((a) => a.kind)).toEqual(["app", "migration"]);
    expect(new Set(rastreio.map((a) => a.digest)).size).toBe(2);
  });
});

describe("título do PR", () => {
  it("vem da execução de pull request; push não tem", async () => {
    const runs = await source.listRuns("loja-web");
    expect(runs.find((r) => r.prNumber === 42)?.title).toMatch(/frete/);
    expect(runs.find((r) => r.prNumber === null)?.title ?? null).toBeNull();
  });
});

describe("sem versão: mostra o commit do build", () => {
  const cell = { target: "api", digest: "sha256:" + "a".repeat(64), version: null };

  it("com o commit, 'build e6f9f84'", () => {
    const info = versionOf({ ...cell, buildSha: "e6f9f84aa" }, false, []);
    expect(info.label).toBe("build e6f9f84");
    expect(versionText(info)).toBe("build e6f9f84");
  });

  it("sem o commit, continua 'sem versão' com o digest curto", () => {
    const info = versionOf(cell, false, []);
    expect(versionText(info)).toBe("sem versão (sha256:aaaaaaaaaaaa)");
  });
});
