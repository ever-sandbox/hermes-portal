import { describe, expect, it } from "vitest";
import { deriveDelivery, environmentList } from "@/features/delivery/derive";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import { collectFixes, listPullRequests, sortGates } from "@/features/pull-requests/explain";
import { summarizeMonorepo } from "@/features/monorepos/summary";
import { buildTimeline } from "@/features/runs/timeline";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");

describe("entrega por overlays", () => {
  it("diz o que está em cada ambiente e por quê", async () => {
    const [runs, delivery] = await Promise.all([
      source.listRuns("loja-web"),
      source.getDelivery("loja-web"),
    ]);
    const view = deriveDelivery(runs, delivery);
    expect(view.targets).toEqual(["checkout-api", "vitrine"]);
    const [dev, homolog, prod] = view.environments;
    expect(dev?.cells.every((c) => c.build?.id === "9003")).toBe(true);
    expect(dev?.cells.every((c) => c.signed === false)).toBe(true);
    expect(homolog?.cells.every((c) => c.matchesPrevious === false)).toBe(true);
    expect(prod?.cells.every((c) => c.matchesPrevious === true)).toBe(true);
    expect(prod?.lastPromotion?.approvals[0]?.user).toBe("carla-vendas");
    expect(homolog?.pending.map((p) => p.number)).toEqual([46]);
  });

  it("marca rollback, congelado e digest sem execução conhecida", async () => {
    const frota = deriveDelivery(await source.listRuns("frota"), await source.getDelivery("frota"));
    const homolog = frota.environments[1];
    const roteirizador = homolog?.cells.find((c) => c.target === "roteirizador");
    expect(roteirizador).toMatchObject({ rollback: true, build: null, smoke: true });
    expect(roteirizador?.signed).toBeNull();
    expect(frota.environments[0]?.cells.every((c) => c.signed === true)).toBe(true);
    expect(homolog?.lastRollback?.number).toBe(18);
    expect(frota.rollbacks.map((p) => p.number)).toEqual([18]);
    const loja = deriveDelivery([], await source.getDelivery("loja"));
    expect(loja.environments.find((e) => e.config.name === "prod")?.config.frozen).toBe(true);
  });

  it("sem hermes.yml: ambientes padrão e extras dos overlays", () => {
    const overlay = {
      target: "api",
      environment: "sandbox",
      path: "p",
      image: null,
      digest: null,
      change: null,
      origin: null,
    };
    expect(environmentList(null, [overlay]).map((e) => e.config.name)).toEqual([
      "dev",
      "homolog",
      "prod",
      "sandbox",
    ]);
    const empty = deriveDelivery([], EMPTY_DELIVERY);
    expect(empty.targets).toEqual([]);
    expect(empty.environments.every((e) => !e.declared)).toBe(true);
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
    // Só execuções de PR: a saúde (da main) não se sabe; os PRs vermelhos contam à parte.
    expect(summary).toMatchObject({ runCount: 2, openPullRequests: 2, health: "unknown" });
    expect(summary.failingPullRequests).toBeGreaterThan(0);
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
