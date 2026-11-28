import { describe, expect, it } from "vitest";
import { deriveEnvironmentFlow, environmentOrder } from "@/features/environments/derive";
import { collectFixes, listPullRequests, sortGates } from "@/features/pull-requests/explain";
import { summarizeMonorepo } from "@/features/monorepos/summary";
import { buildTimeline } from "@/features/runs/timeline";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");

describe("fluxo de ambientes", () => {
  it("mostra o que está em cada ambiente e a promoção pendente", async () => {
    const [runs, deployments] = await Promise.all([
      source.listRuns("loja-web"),
      source.listDeployments("loja-web"),
    ]);
    const flow = deriveEnvironmentFlow(runs, deployments);
    expect(flow.candidate?.run?.id).toBe("9003");
    const [dev, homolog, prod] = flow.environments;
    expect(dev?.run?.id).toBe("9003");
    expect(homolog?.run?.id).toBe("8990");
    expect(prod?.artifacts).toHaveLength(2);
    expect(flow.pending.map((p) => `${p.from}->${p.to}`)).toEqual(["dev->homolog"]);
  });

  it("sem dados: ambientes padrão vazios e nada pendente", () => {
    const flow = deriveEnvironmentFlow([], []);
    expect(flow.candidate).toBeNull();
    expect(flow.environments.map((e) => [e.name, e.sha])).toEqual([
      ["dev", null],
      ["homolog", null],
      ["prod", null],
    ]);
    expect(flow.pending).toEqual([]);
  });

  it("ambientes extras entram depois dos padrão", () => {
    const extra = {
      id: "1",
      sha: "a",
      ref: "main",
      createdAt: "",
      state: "success" as const,
      url: null,
    };
    expect(environmentOrder([{ ...extra, environment: "sandbox" }])).toEqual([
      "dev",
      "homolog",
      "prod",
      "sandbox",
    ]);
  });
});

describe("PR explicado", () => {
  it("agrupa execuções por PR e traz o como corrigir", async () => {
    const runs = await source.listRuns("loja-web");
    const prs = listPullRequests(runs);
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({ number: 42, runCount: 2 });
    const failed = runs.find((r) => r.id === "9001");
    const fixes = collectFixes(failed!.report);
    expect(fixes.map((f) => f.finding.rule_id)).toEqual(["SAST104", "TST201", "CNV002"]);
    expect(fixes.every((f) => f.finding.fix.length > 0)).toBe(true);
    expect(sortGates(failed!.report.gates)[0]?.status).toBe("failed");
  });

  it("resume o monorepo", async () => {
    const monorepo = { name: "estoque", repo: "acme/estoque", description: null };
    const summary = summarizeMonorepo(monorepo, await source.listRuns("estoque"));
    expect(summary).toMatchObject({ runCount: 2, openPullRequests: 2, health: "degraded" });
  });
});

describe("linha do tempo", () => {
  it("separa waves, gates do repositório e cache", async () => {
    const run = await source.getRun("loja-web", "9001");
    const timeline = buildTimeline(run!.report);
    expect(timeline.waves.map((w) => w.targets.map((t) => t.id))).toEqual([
      ["moeda"],
      ["checkout-api", "vitrine"],
    ]);
    expect(timeline.cache).toEqual({ reused: 1, executed: 2, unknown: 0 });
    expect(timeline.notSelected.map((t) => t.id)).toEqual(["admin"]);
    expect(timeline.repoGates.every((g) => !g.target)).toBe(true);
    expect(timeline.durationMs).toBe(456_000);
  });
});
