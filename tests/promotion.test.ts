import { describe, expect, it } from "vitest";
import { deriveDelivery } from "@/features/delivery/derive";
import { awaitingPr, isAllowed, promotionPlans } from "@/features/promotion/eligibility";
import { versionMatrix } from "@/features/promotion/matrix";
import {
  openHref,
  parsePromotionQuery,
  resultHref,
  withoutPromotion,
} from "@/features/promotion/query";
import { semver, versionOf, versionText } from "@/features/promotion/versions";
import type { CandidateView } from "@/features/releases/candidates";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");
const view = async (name: string) =>
  deriveDelivery(await source.listRuns(name), await source.getDelivery(name));
const DIGEST = `sha256:${"a".repeat(64)}`;

function candidate(number: number, state: CandidateView["state"]): CandidateView {
  return {
    key: `pr-${number}`,
    number,
    from: "homolog",
    to: "prod",
    targets: [{ target: "api", image: null, digest: DIGEST, version: null }],
    state,
    pr: null,
    prodPr: null,
    acceptance: null,
    acceptedBy: [],
    createdAt: null,
  };
}

describe("versões", () => {
  it("SemVer, rc, build, liberada e sem versão", () => {
    const cell = (version: string | null) => ({ target: "api", digest: DIGEST, version });
    expect(semver("1.4.0")).toBe("v1.4.0");
    expect(semver("rc.3")).toBe("rc.3");
    expect(versionOf(cell("1.4.0"), true, [])).toMatchObject({ label: "v1.4.0", kind: "release" });
    expect(versionOf(cell("1.5.0"), false, [])).toMatchObject({ label: "v1.5.0", kind: "build" });
    expect(versionOf(cell("1.5.0-rc.2"), false, [])).toMatchObject({ kind: "rc" });
    const open = [candidate(2, "awaiting")];
    expect(versionOf(cell("1.5.0"), false, open)).toMatchObject({
      label: "v1.5.0-rc.2",
      kind: "rc",
      candidate: 2,
    });
    expect(versionOf(cell(null), false, open).label).toBe("rc.2");
    // Candidata já liberada não deixa o rótulo rc; em produção nunca é rc.
    expect(versionOf(cell("1.5.0"), false, [candidate(2, "in-prod")]).kind).toBe("build");
    expect(versionOf(cell("1.5.0"), true, open).kind).toBe("release");
    const none = versionOf(cell(null), false, []);
    expect(none.label).toBe("sem versão");
    expect(versionText(none)).toBe("sem versão (sha256:aaaaaaaaaaaa)");
    expect(versionOf(undefined, false, []).label).toBe("sem imagem");
  });
});

describe("matriz target × ambiente", () => {
  it("versão, digest, data e PR de entrada (estoque)", async () => {
    const rows = versionMatrix(await view("estoque"));
    expect(rows.map((r) => r.target)).toEqual(["estoque-api", "painel", "sincronizador"]);
    const api = rows[0]?.cells ?? [];
    expect(api.map((c) => c.environment)).toEqual(["dev", "homolog", "perf", "prod"]);
    expect(api.map((c) => c.version.label)).toEqual(["v1.5.0", "v1.4.1", "v1.4.1", "v1.4.0"]);
    expect(api[3]).toMatchObject({ prNumber: 22, enteredAt: "2026-11-10T14:00:00Z" });
    expect(api[3]?.pullRequest?.mergedBy).toBe("carla-vendas");
    const painel = rows[1]?.cells ?? [];
    expect(painel[0]?.version.kind).toBe("none");
    expect(painel[1]).toMatchObject({ prNumber: null, enteredAt: null });
    expect(painel[1]?.version.label).toBe("sem imagem");
  });

  it("filtra um target e mostra rc da candidata aberta (frota)", async () => {
    const rows = versionMatrix(await view("frota"), "roteirizador");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.cells.map((c) => c.version.label)).toEqual([
      "build 9c2f4e1",
      "rc.1",
      "sem versão",
    ]);
  });
});

describe("pode receber", () => {
  it("diferenças de → para, produção e ambiente extra (estoque)", async () => {
    const plans = promotionPlans(await view("estoque"));
    expect(plans.map((p) => [p.env.name, p.source, p.status, p.production])).toEqual([
      ["homolog", "dev", "ready", false],
      ["perf", "homolog", "ready", false],
      ["prod", "homolog", "ready", true],
    ]);
    const homolog = plans[0]?.items ?? [];
    expect(homolog.map((i) => [i.target, i.current.label, i.next.label])).toEqual([
      ["estoque-api", "v1.4.1", "v1.5.0"],
      ["painel", "sem imagem", "sem versão"],
    ]);
    expect(plans[1]?.items.map((i) => i.target)).toEqual(["sincronizador"]);
    expect(plans[2]?.items.map((i) => [i.current.label, i.next.label])).toEqual([
      ["v1.4.0", "v1.4.1"],
      ["v0.8.2", "v0.9.0"],
    ]);
  });

  it("depois do pedido, espera o PR só no destino pedido e enquanto ele não aparece", async () => {
    const [homolog, perf] = promotionPlans(await view("estoque"));
    if (!homolog || !perf) throw new Error("fixture estoque mudou");
    expect(awaitingPr(homolog, "homolog")).toBe(true);
    expect(awaitingPr(perf, "homolog")).toBe(false);
    expect(awaitingPr(homolog, null)).toBe(false);
    expect(awaitingPr({ ...homolog, status: "open-pr" }, "homolog")).toBe(false);
  });

  it("congelado não tem botão, mesmo com diferença (loja)", async () => {
    const plans = promotionPlans(await view("loja"));
    const prod = plans.find((p) => p.env.name === "prod");
    expect(prod?.status).toBe("frozen");
    expect(plans.find((p) => p.env.name === "homolog")?.status).toBe("ready");
    expect(isAllowed(plans, "prod", "")).toBe(false);
  });

  it("PR aberto no destino aparece no lugar do botão (loja-web e frota)", async () => {
    const web = promotionPlans(await view("loja-web"));
    expect(web.map((p) => [p.env.name, p.status, p.openPr?.number ?? null])).toEqual([
      ["homolog", "open-pr", 46],
      ["prod", "up-to-date", null],
    ]);
    const frota = promotionPlans(await view("frota"));
    expect(frota.map((p) => [p.env.name, p.status, p.openPr?.kind ?? null])).toEqual([
      ["homolog", "ready", null],
      ["prod", "open-pr", "candidate"],
    ]);
  });

  it("filtro por target e o que o servidor permite", async () => {
    const estoque = await view("estoque");
    const plans = promotionPlans(estoque);
    expect(isAllowed(plans, "homolog", "")).toBe(true);
    expect(isAllowed(plans, "homolog", "painel")).toBe(true);
    expect(isAllowed(plans, "homolog", "sincronizador")).toBe(false);
    expect(isAllowed(plans, "dev", "")).toBe(false);
    expect(isAllowed(plans, "nao-existe", "")).toBe(false);
    const only = promotionPlans(estoque, "sincronizador");
    expect(only.map((p) => [p.env.name, p.status])).toEqual([
      ["homolog", "up-to-date"],
      ["perf", "ready"],
      ["prod", "ready"],
    ]);
  });

  it("workflow presente ou ausente nos exemplos", async () => {
    expect(await source.getPromoteWorkflow("estoque")).toBe("present");
    expect(await source.getPromoteWorkflow("frota")).toBe("missing");
    expect(await source.getPromoteWorkflow("nao-existe")).toBe("unknown");
  });
});

describe("estado da promoção na URL", () => {
  it("abre, fecha e devolve o resultado", () => {
    const here = "/monorepos/estoque?aba=ambientes";
    expect(openHref(here, "prod", "")).toBe(
      "/monorepos/estoque?aba=ambientes&promover=prod#promover-dialogo",
    );
    expect(withoutPromotion(`${here}&promover=prod&alvo=x&login=erro`)).toBe(here);
    expect(resultHref(here, "prod", { ok: true, runId: "123", simulated: false })).toBe(
      `${here}&promovido=prod&promocao=ok&execucao=123#promover`,
    );
    expect(parsePromotionQuery({ promover: "prod", alvo: "api" }).open).toEqual({
      env: "prod",
      target: "api",
    });
    expect(
      parsePromotionQuery({ promocao: "ok", promovido: "prod", execucao: "x1" }).result,
    ).toEqual({ ok: true, env: "prod", runId: null, simulated: false });
    expect(parsePromotionQuery({ promocao: "forbidden", promovido: "prod" }).result).toEqual({
      ok: false,
      env: "prod",
      code: "forbidden",
    });
    expect(parsePromotionQuery({ promocao: "<script>" }).result).toBeNull();
    expect(parsePromotionQuery({ login: "erro" }).loginError).toBe(true);
  });
});
