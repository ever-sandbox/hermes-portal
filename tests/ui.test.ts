import { describe, expect, it } from "vitest";
import { activeSection, crumbsFor } from "@/components/shell/nav";
import { deriveDelivery } from "@/features/delivery/derive";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import { applyFilters, facetCounts, parseFilters, toggleHref } from "@/features/monorepos/filters";
import { environmentSync, healthFromVerdict, overallSync } from "@/features/monorepos/health";
import { summarizeMonorepo } from "@/features/monorepos/summary";
import { stackAbbr } from "@/features/tree/stack";
import { formatRelative } from "@/lib/format";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");

async function summaries() {
  const monorepos = await source.listMonorepos();
  return Promise.all(
    monorepos.map(async (p) =>
      summarizeMonorepo(p, await source.listRuns(p.name), await source.getDelivery(p.name)),
    ),
  );
}

describe("saúde e sincronia", () => {
  it("saúde vem do veredito da última execução", () => {
    expect(healthFromVerdict("passed")).toBe("healthy");
    expect(healthFromVerdict("waived")).toBe("healthy");
    expect(healthFromVerdict("failed")).toBe("degraded");
    expect(healthFromVerdict("error")).toBe("degraded");
    expect(healthFromVerdict("blocked")).toBe("degraded");
    expect(healthFromVerdict("skipped:inert")).toBe("unknown");
    expect(healthFromVerdict(null)).toBe("unknown");
  });

  it("ambiente com promoção pendente fica pendente; sem overlay, sem dados", async () => {
    const view = deriveDelivery(
      await source.listRuns("loja-web"),
      await source.getDelivery("loja-web"),
    );
    const envs = environmentSync(view);
    expect(envs.map((e) => [e.name, e.sync])).toEqual([
      ["dev", "synced"],
      ["homolog", "pending"],
      ["prod", "synced"],
    ]);
    expect(overallSync(envs)).toBe("pending");
    expect(overallSync(environmentSync(deriveDelivery([], EMPTY_DELIVERY)))).toBe("unknown");
    expect(overallSync([{ name: "dev", sync: "synced" }])).toBe("synced");
  });

  it("resume cada monorepo com saúde e sincronia", async () => {
    const byName = Object.fromEntries((await summaries()).map((s) => [s.monorepo.name, s]));
    expect(byName.loja).toMatchObject({ health: "healthy", runCount: 3, openPullRequests: 2 });
    expect(byName["loja-web"]).toMatchObject({ health: "healthy", sync: "pending" });
    expect(byName.relatorios).toMatchObject({ health: "unknown", sync: "unknown", latest: null });
  });
});

describe("filtros de monorepos", () => {
  it("lê a URL, ignora valores desconhecidos e monta links", () => {
    const filters = parseFilters({
      q: " loja ",
      saude: "healthy,xyz",
      sync: ["pending"],
      ver: "lista",
    });
    expect(filters).toEqual({
      q: "loja",
      health: ["healthy"],
      sync: ["pending"],
      team: [],
      view: "list",
    });
    expect(toggleHref(filters, { health: [], team: ["vendas"] })).toBe(
      "/monorepos?q=loja&time=vendas&sync=pending&ver=lista",
    );
    expect(toggleHref(parseFilters({}), {})).toBe("/monorepos");
    expect(parseFilters({ time: "vendas,../x,Ruim" }).team).toEqual(["vendas"]);
  });

  it("filtra por texto e facetas e conta por faceta", async () => {
    const all = await summaries();
    const degraded = applyFilters(all, parseFilters({ saude: "degraded" }));
    expect(degraded.map((s) => s.monorepo.name)).toEqual(["estoque", "frota"]);
    expect(applyFilters(all, parseFilters({ q: "ESTOQUE" }))).toHaveLength(1);
    const counts = facetCounts(all, "");
    expect(counts.health.healthy + counts.health.degraded + counts.health.unknown).toBe(all.length);
  });
});

describe("navegação", () => {
  it("migalhas seguem a URL (Monorepos → monorepo → PR/execução/target)", () => {
    expect(crumbsFor("/").map((c) => c.label)).toEqual(["Visão geral"]);
    expect(crumbsFor("/execucoes").map((c) => c.label)).toEqual(["Execuções"]);
    expect(crumbsFor("/times").map((c) => c.label)).toEqual(["Times"]);
    expect(crumbsFor("/monorepos/loja/pr/2").map((c) => c.label)).toEqual([
      "Monorepos",
      "loja",
      "PR #2",
    ]);
    expect(crumbsFor("/monorepos/loja/runs/9").at(-1)).toEqual({
      label: "Execução 9",
      href: "/monorepos/loja/runs/9",
    });
    expect(crumbsFor("/monorepos/loja/targets/apps-web").at(-1)?.label).toBe("apps-web");
    expect(crumbsFor("/monorepos/loja/releases").at(-1)?.label).toBe("Releases");
  });

  it("seção ativa da barra lateral", () => {
    expect(activeSection("/")).toBe("visao");
    expect(activeSection("/times")).toBe("times");
    expect(activeSection("/monorepos")).toBe("monorepos");
    expect(activeSection("/monorepos/loja")).toBe("monorepos");
    expect(activeSection("/monorepos/loja/pr/1")).toBe("monorepos");
    expect(activeSection("/monorepos/loja/targets/x")).toBe("targets");
    expect(activeSection("/monorepos/loja/runs/1")).toBe("execucoes");
    expect(activeSection("/releases")).toBe("releases");
    expect(activeSection("/monorepos/loja/releases")).toBe("releases");
  });
});

describe("formatação", () => {
  it("tempo relativo e sigla da stack", () => {
    const now = Date.parse("2026-11-28T12:00:00Z");
    expect(formatRelative("2026-11-28T10:00:00Z", now)).toBe("há 2 horas");
    expect(formatRelative("2026-11-27T12:00:00Z", now)).toBe("ontem");
    expect(formatRelative("2026-11-28T11:59:50Z", now)).toBe("agora há pouco");
    expect(formatRelative(null, now)).toBe("sem data");
    expect(stackAbbr("dotnet")).toBe(".N");
    expect(stackAbbr("Elixir")).toBe("EL");
    expect(stackAbbr("")).toBe("?");
  });
});
