import { describe, expect, it } from "vitest";
import { summarizeMonorepo } from "@/features/monorepos/summary";
import { deriveDelivery } from "@/features/delivery/derive";
import { listTargets, targetEnvironments, targetHistory } from "@/features/targets/derive";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import {
  filterTargets,
  parseTargetFilters,
  targetFacet,
  targetFilterHref,
} from "@/features/targets/filters";
import { groupByTeam, teamFor, teamName } from "@/features/teams/derive";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");

async function everything() {
  const [monorepos, { teams }] = await Promise.all([source.listMonorepos(), source.listTeams()]);
  const data = await Promise.all(
    monorepos.map(async (m) => {
      const [runs, delivery] = await Promise.all([
        source.listRuns(m.name),
        source.getDelivery(m.name),
      ]);
      const team = teamFor(m, teams);
      return {
        summary: summarizeMonorepo(m, runs, delivery, team),
        targets: listTargets(m.name, team, runs, deriveDelivery(runs, delivery)),
      };
    }),
  );
  return { teams, data };
}

describe("times", () => {
  it("cada time tem seus monorepos; um time tem mais de um", async () => {
    const { teams, data } = await everything();
    const groups = groupByTeam(
      data.map((d) => d.summary),
      teams,
    );
    const byTeam = Object.fromEntries(
      groups.map((g) => [teamName(g.team), g.items.map((s) => s.monorepo.name).sort()]),
    );
    expect(byTeam["Time Vendas"]).toEqual(["loja", "loja-web"]);
    expect(byTeam["Time Logística"]).toEqual(["estoque", "frota"]);
    expect(groups.some((g) => g.items.length > 1)).toBe(true);
  });

  it("monorepo sem time declarado vai para 'Sem time'", () => {
    const orphan = { name: "x", repo: "acme/x", description: null };
    expect(teamFor(orphan, [])).toBeNull();
    const groups = groupByTeam([{ team: null, id: 1 }], []);
    expect(groups.map((g) => teamName(g.team))).toEqual(["Sem time"]);
  });
});

describe("targets", () => {
  it("lista targets do monorepo com saúde pela última execução em que entraram", async () => {
    const runs = await source.listRuns("estoque");
    const targets = listTargets("estoque", null, runs, deriveDelivery(runs, EMPTY_DELIVERY));
    expect(targets.map((t) => t.id)).toEqual([
      "estoque-api",
      "painel",
      "reserva-core",
      "sincronizador",
    ]);
    const byId = Object.fromEntries(targets.map((t) => [t.id, t]));
    expect(byId["estoque-api"]?.health).toBe("degraded");
    expect(byId["reserva-core"]?.health).toBe("healthy");
    expect(byId.painel).toMatchObject({ health: "unknown", lastRun: null });
  });

  it("histórico do target, da execução mais recente para a mais antiga", async () => {
    const history = targetHistory(await source.listRuns("loja-web"), "checkout-api");
    expect(history.map((h) => h.run.id)).toEqual(["9004", "9003", "9002", "9001", "8990"]);
    expect(history.find((h) => h.run.id === "9001")?.health).toBe("degraded");
  });

  it("digest por ambiente vem do overlay, ligado ao build e ao PR", async () => {
    const [runs, delivery] = await Promise.all([
      source.listRuns("loja-web"),
      source.getDelivery("loja-web"),
    ]);
    const envs = targetEnvironments(deriveDelivery(runs, delivery), "checkout-api");
    expect(envs.map((e) => e.environment)).toEqual(["dev", "homolog", "prod"]);
    expect(envs.map((e) => e.build?.id)).toEqual(["9003", "8990", "8990"]);
    expect(envs.map((e) => e.pullRequest?.number)).toEqual([45, 40, 41]);
    expect(envs[0]?.smoke).toBe(true);
    expect(envs[2]?.overlay).toBe(
      "infra/kubernetes/kustomize/checkout-api/overlays/prod/kustomization.yaml",
    );
  });

  it("filtros dos targets de um monorepo por stack e saúde", async () => {
    const all = (await everything()).data.flatMap((d) => d.targets);
    const java = filterTargets(all, parseTargetFilters({ stack: "java" }));
    expect(new Set(java.map((t) => t.monorepo))).toEqual(new Set(["frota", "loja", "loja-web"]));
    const estoque = all.filter((t) => t.monorepo === "estoque");
    const counts = targetFacet(estoque, parseTargetFilters({}), "health");
    expect([...counts.values()].reduce((a, b) => a + b, 0)).toBe(estoque.length);
    const filtered = filterTargets(estoque, parseTargetFilters({ saude: "healthy,degraded" }));
    expect(filtered.every((t) => t.health !== "unknown")).toBe(true);
    const base = "/monorepos/estoque/targets";
    expect(targetFilterHref(base, parseTargetFilters({}), { stack: ["go"] })).toBe(
      `${base}?stack=go`,
    );
    expect(targetFilterHref(base, parseTargetFilters({ stack: "go" }), { stack: [] })).toBe(base);
    expect(parseTargetFilters({ stack: "<script>" }).stack).toEqual([]);
  });
});
