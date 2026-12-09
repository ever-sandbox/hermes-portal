import { describe, expect, it } from "vitest";
import {
  activeSection,
  crumbsFor,
  currentMonorepo,
  HOME_ITEM,
  monorepoNav,
  monorepoNavItem,
} from "@/components/shell/nav";
import { findTrigger, trapFocusIndex } from "@/components/ui/focus";
import { deriveDelivery } from "@/features/delivery/derive";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import { applyFilters, facetCounts, parseFilters, toggleHref } from "@/features/monorepos/filters";
import { environmentSync, healthFromVerdict, overallSync } from "@/features/monorepos/health";
import { loadMonorepo } from "@/features/monorepos/load";
import { sectionCounts } from "@/features/monorepos/section-page";
import { summarizeMonorepo } from "@/features/monorepos/summary";
import { stackAbbr } from "@/features/tree/stack";
import { formatRelative } from "@/lib/format";
import { legacyGlobalHref, legacyTabHref, sectionHref, targetHref } from "@/lib/routes";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");

async function summaries() {
  const monorepos = await source.listMonorepos();
  return Promise.all(
    monorepos.map(async (p) =>
      summarizeMonorepo(
        p,
        await source.listRuns(p.name),
        await source.getDelivery(p.name),
        null,
        await source.getMainHealth(p.name),
      ),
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
    // A main vermelha deixa o repositório degradado, mesmo com a última execução verde.
    expect(byName["loja-web"]).toMatchObject({ health: "degraded", sync: "pending" });
    // PR vermelho (#21) não derruba a saúde: vale a main.
    expect(byName.frota).toMatchObject({ health: "healthy", failingPullRequests: 1 });
    // Só execuções de PR: a saúde da main não se sabe.
    expect(byName.estoque).toMatchObject({ health: "unknown", latestMain: null });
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
      all: false,
    });
    expect(parseFilters({ escopo: "todos" }).all).toBe(true);
    expect(toggleHref(parseFilters({}), { all: true })).toBe("/monorepos?escopo=todos");
    expect(toggleHref(filters, { health: [], team: ["vendas"] })).toBe(
      "/monorepos?q=loja&time=vendas&sync=pending&ver=lista",
    );
    expect(toggleHref(parseFilters({}), {})).toBe("/monorepos");
    expect(parseFilters({ time: "vendas,../x,Ruim" }).team).toEqual(["vendas"]);
  });

  it("filtra por texto e facetas e conta por faceta", async () => {
    const all = await summaries();
    const degraded = applyFilters(all, parseFilters({ saude: "degraded" }));
    expect(degraded.map((s) => s.monorepo.name)).toEqual(["loja-web"]);
    expect(applyFilters(all, parseFilters({ q: "ESTOQUE" }))).toHaveLength(1);
    const counts = facetCounts(all, "");
    expect(counts.health.healthy + counts.health.degraded + counts.health.unknown).toBe(all.length);
  });
});

describe("navegação", () => {
  const labels = (path: string) => crumbsFor(path).map((c) => c.label);

  it("migalhas: Monorepos › <repo> › <seção> › <item>", () => {
    expect(labels("/")).toEqual(["Início"]);
    expect(labels("/monorepos")).toEqual(["Monorepos"]);
    expect(labels("/monorepos/loja")).toEqual(["Monorepos", "loja"]);
    expect(labels("/monorepos/loja/ambientes")).toEqual(["Monorepos", "loja", "Ambientes"]);
    expect(labels("/monorepos/loja/candidatas")).toEqual(["Monorepos", "loja", "Candidatas"]);
    expect(labels("/monorepos/loja/execucoes")).toEqual(["Monorepos", "loja", "Execuções"]);
    expect(labels("/monorepos/loja/releases")).toEqual(["Monorepos", "loja", "Releases"]);
    expect(labels("/monorepos/loja/pr/2")).toEqual(["Monorepos", "loja", "Pull requests", "PR #2"]);
    expect(crumbsFor("/monorepos/loja/pr/2")[2]?.href).toBe("/monorepos/loja/prs");
    expect(crumbsFor("/monorepos/loja/runs/9").slice(2)).toEqual([
      { label: "Execuções", href: "/monorepos/loja/execucoes" },
      { label: "Execução 9", href: "/monorepos/loja/runs/9" },
    ]);
    expect(crumbsFor("/monorepos/loja/targets/apps-web").slice(2)).toEqual([
      { label: "Targets", href: "/monorepos/loja/targets" },
      { label: "apps-web", href: "/monorepos/loja/targets/apps-web" },
    ]);
    expect(labels("/monorepos/loja/desconhecido")).toEqual(["Monorepos", "loja"]);
    expect(labels("/monorepos/meu%20repo")).toEqual(["Monorepos", "meu repo"]);
  });

  it("seção ativa: a lista ou a seção do monorepo aberto", () => {
    expect(activeSection("/")).toBe("inicio");
    expect(activeSection("/monorepos")).toBe("monorepos");
    expect(activeSection("/monorepos/loja")).toBe("visao");
    expect(activeSection("/monorepos/loja/targets")).toBe("targets");
    expect(activeSection("/monorepos/loja/targets/x")).toBe("targets");
    expect(activeSection("/monorepos/loja/ambientes")).toBe("ambientes");
    expect(activeSection("/monorepos/loja/candidatas")).toBe("candidatas");
    expect(activeSection("/monorepos/loja/prs")).toBe("prs");
    expect(activeSection("/monorepos/loja/pr/1")).toBe("prs");
    expect(activeSection("/monorepos/loja/execucoes")).toBe("execucoes");
    expect(activeSection("/monorepos/loja/runs/1")).toBe("execucoes");
    expect(activeSection("/monorepos/loja/releases")).toBe("releases");
  });

  it("barra lateral: só Monorepos fora de um monorepo; dentro, um link só para ele", () => {
    expect(currentMonorepo("/monorepos")).toBeNull();
    expect(currentMonorepo("/monorepos/loja/runs/1")).toBe("loja");
    expect(HOME_ITEM.href).toBe("/monorepos");
    expect(monorepoNav("loja").map((i) => i.href)).toEqual([
      "/monorepos/loja",
      "/monorepos/loja/targets",
      "/monorepos/loja/ambientes",
      "/monorepos/loja/candidatas",
      "/monorepos/loja/prs",
      "/monorepos/loja/execucoes",
      "/monorepos/loja/releases",
    ]);
    // As seções ficam nas abas; a barra lateral leva à visão geral (UX-P1-03).
    expect(monorepoNavItem("loja")).toEqual({
      id: "visao",
      href: "/monorepos/loja",
      label: "loja",
    });
  });
});

describe("rotas antigas", () => {
  it("?aba= da página do monorepo vai para a seção, mantendo os outros parâmetros", () => {
    expect(legacyTabHref("loja", {})).toBeNull();
    expect(legacyTabHref("loja", { aba: "ambientes" })).toBe("/monorepos/loja/ambientes");
    expect(legacyTabHref("loja", { aba: "ambientes", amb: "prod", promover: "prod" })).toBe(
      "/monorepos/loja/ambientes?amb=prod&promover=prod",
    );
    expect(legacyTabHref("loja", { aba: "candidatas" })).toBe("/monorepos/loja/candidatas");
    expect(legacyTabHref("loja", { aba: "prs" })).toBe("/monorepos/loja/prs");
    expect(legacyTabHref("loja", { aba: "execucoes" })).toBe("/monorepos/loja/execucoes");
    expect(legacyTabHref("loja", { aba: "targets" })).toBe("/monorepos/loja/targets");
    expect(legacyTabHref("loja", { aba: "arvore" })).toBe("/monorepos/loja");
    expect(legacyTabHref("loja", { aba: ["ambientes", "x"] })).toBe("/monorepos/loja/ambientes");
    expect(legacyTabHref("loja", { aba: "nada" })).toBe("/monorepos/loja");
    expect(legacyTabHref("meu repo", { aba: "ambientes" })).toBe("/monorepos/meu%20repo/ambientes");
  });

  it("páginas globais vão para a lista de monorepos (ou para dentro do monorepo)", () => {
    expect(legacyGlobalHref("/", {})).toBe("/monorepos");
    expect(legacyGlobalHref("/", { time: "vendas", x: "1" })).toBe("/monorepos?time=vendas");
    expect(legacyGlobalHref("/times", {})).toBe("/monorepos?de=times");
    expect(legacyGlobalHref("/execucoes", {})).toBe("/monorepos?de=execucoes");
    expect(legacyGlobalHref("/releases", { q: "loja" })).toBe("/monorepos?q=loja&de=releases");
    expect(legacyGlobalHref("/candidatas", {})).toBe(
      "/monorepos?de=candidatas#candidatas-em-andamento",
    );
    expect(legacyGlobalHref("/targets", { time: "vendas" })).toBe(
      "/monorepos?time=vendas&de=targets",
    );
    expect(legacyGlobalHref("/targets", { monorepo: "loja", stack: "go", time: "vendas" })).toBe(
      "/monorepos/loja/targets?stack=go",
    );
    expect(legacyGlobalHref("/targets", { monorepo: "loja,frota" })).toBe("/monorepos?de=targets");
  });

  it("rotas novas das seções", () => {
    expect(sectionHref("loja", "visao")).toBe("/monorepos/loja");
    expect(sectionHref("loja", "ambientes")).toBe("/monorepos/loja/ambientes");
    expect(targetHref("loja", "apps/web")).toBe("/monorepos/loja/targets/apps%2Fweb");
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

describe("abas do monorepo", () => {
  it("cada seção mostra a contagem, releases inclusive (da mesma leitura da seção)", async () => {
    const monorepo = (await source.listMonorepos()).find((m) => m.name === "loja-web");
    if (!monorepo) throw new Error("fixture loja-web ausente");
    const data = await loadMonorepo(monorepo, []);
    const releases = await source.listReleases("loja-web");
    expect(releases.length).toBeGreaterThan(0);
    const counts = sectionCounts(data, releases);
    expect(counts).toMatchObject({
      targets: data.targets.length,
      candidatas: data.delivery.candidates.length,
      execucoes: data.runs.length,
      releases: releases.length,
    });
    expect(counts.visao).toBeUndefined();
    // Falha ao ler as releases: a aba fica sem número em vez de mostrar 0.
    expect(sectionCounts(data, null).releases).toBeUndefined();
    expect(sectionCounts(data, []).releases).toBe(0);
  });
});

describe("diálogo pelo teclado", () => {
  it("Tab e Shift+Tab dão a volta sem sair do diálogo", () => {
    expect(trapFocusIndex(3, 2, false)).toBe(0);
    expect(trapFocusIndex(3, 0, true)).toBe(2);
    expect(trapFocusIndex(3, 1, false)).toBeNull();
    expect(trapFocusIndex(3, 1, true)).toBeNull();
    expect(trapFocusIndex(3, -1, false)).toBe(0);
    expect(trapFocusIndex(3, -1, true)).toBe(2);
    expect(trapFocusIndex(0, -1, false)).toBeNull();
  });

  it("acha o botão que abriu o diálogo pelo href, para devolver o foco", () => {
    const link = (href: string) => ({ getAttribute: () => href }) as unknown as HTMLElement;
    const open = link("/monorepos/loja/ambientes?promover=prod#promover-dialogo");
    const root = {
      querySelectorAll: () => [link("/monorepos/loja/ambientes"), open],
    } as unknown as ParentNode;
    expect(findTrigger(root, "/monorepos/loja/ambientes?promover=prod#promover-dialogo")).toBe(
      open,
    );
    expect(findTrigger(root, "/outro")).toBeNull();
  });
});
