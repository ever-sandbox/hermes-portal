import { describe, expect, it } from "vitest";
import {
  devModeStatus,
  overlayFile,
  parseDevMode,
  parseOverlay,
  parseOverlayFile,
  parsePromotionTitle,
  parseRepoConfig,
  prNumberFromMessage,
} from "@/lib/data/parse-delivery";
import { FixtureSource } from "@/lib/fixtures/fixture-source";
import { mapLimit, TtlCache } from "@/lib/github/cache";
import {
  hermesCiState,
  labelApprovals,
  reviewApprovals,
  toMergeState,
  toPromotion,
} from "@/lib/github/delivery-mappers";

const HERMES_YML = `
version: 2
produto: loja
ciclo:
  ambientes:
    - nome: dev
      automatico: true
      smoke: true
    - nome: homolog
      promove_de: dev
    - nome: prod
      promove_de: homolog
      producao: true
      aprovadores: [ana]
  entrega:
    pausar: [prod]
seguranca:
  nivel: silver
  modo: block
alvos:
  smoke:
    loja-api: { porta: 8080 }
engine:
  ref: hermes/v0.9.1
`;

describe("hermes.yml", () => {
  it("lê ambientes, smoke, congelados e nível de segurança", () => {
    const config = parseRepoConfig(HERMES_YML);
    expect(config.environments.map((e) => [e.name, e.smoke, e.frozen, e.production])).toEqual([
      ["dev", true, false, false],
      ["homolog", false, false, false],
      ["prod", false, true, true],
    ]);
    expect(config.environments[2]?.approvers).toEqual(["ana"]);
    expect(config.securityLevel).toBe("silver");
    expect(config.smokeTargets).toEqual(["loja-api"]);
    expect(config.engineRef).toBe("hermes/v0.9.1");
  });

  it("tolera campos ausentes e nível desconhecido", () => {
    const config = parseRepoConfig("version: 2\nseguranca: { nivel: diamante }\n");
    expect(config.environments).toEqual([]);
    expect(config.securityLevel).toBeNull();
    expect(() => parseRepoConfig("ciclo: [")).toThrow();
  });
});

describe("overlays", () => {
  it("monta e reconhece o caminho do kustomization", () => {
    const path = overlayFile("loja-api", "homolog");
    expect(parseOverlayFile(path)).toEqual({ target: "loja-api", environment: "homolog" });
    expect(parseOverlayFile("infra/kubernetes/kustomize/loja-api/base/kustomization.yaml")).toBe(
      null,
    );
  });

  it("extrai imagem e digest", () => {
    const yaml = "images:\n- name: ghcr.io/acme/api\n  digest: sha256:abc\nresources: [../../base]";
    expect(parseOverlay(yaml)).toEqual({ image: "ghcr.io/acme/api", digest: "sha256:abc" });
    expect(parseOverlay("resources: []")).toEqual({ image: null, digest: null });
  });
});

describe("PRs do Hermes", () => {
  it("reconhece promoção e rollback pelo título", () => {
    expect(parsePromotionTitle("hermes: promover homolog (bb6de2d)")).toEqual({
      kind: "promotion",
      environment: "homolog",
      sha7: "bb6de2d",
      candidate: null,
    });
    expect(parsePromotionTitle("hermes: candidata 3 para prod (fe7dea7)")).toEqual({
      kind: "candidate",
      environment: "prod",
      sha7: "fe7dea7",
      candidate: 3,
    });
    expect(parsePromotionTitle("hermes: promover prod com a candidata 4 (aa11bb2)")).toEqual({
      kind: "promotion",
      environment: "prod",
      sha7: "aa11bb2",
      candidate: 4,
    });
    expect(parsePromotionTitle("hermes: rollback dev (8276a62)")?.kind).toBe("rollback");
    expect(parsePromotionTitle("chore(hermes): rollback")?.environment).toBeNull();
    expect(parsePromotionTitle("feat: outra coisa")).toBeNull();
  });

  it("acha o número do PR no commit de squash", () => {
    expect(prNumberFromMessage("hermes: promover dev (6b0668e) (#35)\n\ncorpo")).toBe(35);
    expect(prNumberFromMessage("chore(hermes): promover dev")).toBeNull();
  });

  const raw = {
    number: 36,
    title: "hermes: promover homolog (bb6de2d)",
    html_url: "u",
    state: "closed",
    user: { login: "bot" },
    created_at: "t",
    merged_at: "m",
    labels: [{ name: "hermes:aprovado" }, "x"],
    auto_merge: null,
  };

  it("mapeia o PR e o estado", () => {
    expect(toPromotion(raw)).toMatchObject({ state: "merged", labels: ["hermes:aprovado", "x"] });
    expect(toPromotion({ ...raw, merged_at: null })?.state).toBe("closed");
    expect(toPromotion({ ...raw, state: "open", merged_at: null })?.state).toBe("open");
    expect(toPromotion({ ...raw, title: "fix: x" })).toBeNull();
  });

  it("conta a última revisão de cada pessoa", () => {
    const approvals = reviewApprovals([
      { user: { login: "ana" }, state: "APPROVED", submitted_at: "1" },
      { user: { login: "ana" }, state: "COMMENTED" },
      { user: { login: "bia" }, state: "APPROVED" },
      { user: { login: "bia" }, state: "CHANGES_REQUESTED" },
    ]);
    expect(approvals).toEqual([{ user: "ana", via: "review", at: "1" }]);
  });

  it("etiqueta removida anula quem a colocou antes", () => {
    const label = { name: "hermes:aprovado" };
    const ev = (event: string, login: string, at: string) => ({
      event,
      actor: { login },
      label,
      created_at: at,
    });
    expect(labelApprovals([ev("labeled", "ana", "1"), ev("unlabeled", "bia", "2")])).toEqual([]);
    expect(labelApprovals([ev("unlabeled", "x", "1"), ev("labeled", "ana", "2")])).toEqual([
      { user: "ana", via: "label", at: "2" },
    ]);
  });

  it("estado do Hermes CI: status vence check run", () => {
    const run = { name: "Hermes CI", status: "completed", conclusion: "failure" };
    expect(hermesCiState([{ context: "Hermes CI", state: "success" }], [run])).toBe("success");
    expect(hermesCiState([], [run])).toBe("failure");
    expect(hermesCiState([], [{ ...run, status: "in_progress" }])).toBe("pending");
    expect(hermesCiState([{ context: "outro", state: "error" }], [])).toBe("missing");
    const other = { name: "hermes / plano e gates", status: "in_progress", conclusion: null };
    expect(hermesCiState([], [other])).toBe("pending");
    expect(toMergeState("dirty")).toBe("conflict");
    expect(toMergeState(undefined)).toBe("unknown");
  });
});

describe("modo desenvolvimento", () => {
  it("lê a validade e classifica", () => {
    const devMode = parseDevMode("governanca:\n  modo_dev:\n    expira: 2026-12-31\n    motivo: x");
    expect(devMode?.expires).toBe("2026-12-31");
    expect(devModeStatus(devMode, "2026-11-28")).toBe("active");
    expect(devModeStatus(devMode, "2027-01-01")).toBe("expired");
    expect(devModeStatus(devMode, "2026-01-01")).toBe("too-long");
    expect(devModeStatus(null, "2026-11-28")).toBe("off");
    expect(parseDevMode("governanca: {}")).toBeNull();
  });
});

describe("cache e concorrência", () => {
  it("TtlCache reaproveita até expirar e não guarda falhas", async () => {
    let now = 0;
    let calls = 0;
    const cache = new TtlCache<number>(10, () => now);
    const load = async () => (calls += 1);
    await cache.get("k", load);
    await cache.get("k", load);
    now = 11;
    await cache.get("k", load);
    expect(calls).toBe(2);
    await expect(cache.get("e", () => Promise.reject(new Error("x")))).rejects.toThrow();
    expect(await cache.get("e", async () => 7)).toBe(7);
  });

  it("mapLimit preserva a ordem", async () => {
    expect(await mapLimit([3, 1, 2], 2, async (n) => n * 2)).toEqual([6, 2, 4]);
  });
});

describe("fixtures de entrega", () => {
  const source = new FixtureSource("fixtures");

  it("cobrem overlays, rollback, congelado e PR pendente", async () => {
    const frota = await source.getDelivery("frota");
    expect(frota.overlays.every((o) => o.path.endsWith("/kustomization.yaml"))).toBe(true);
    expect(frota.promotions.some((p) => p.kind === "rollback" && p.state === "merged")).toBe(true);
    expect(frota.promotions.some((p) => p.approvals.some((a) => a.via === "label"))).toBe(true);
    const loja = await source.getDelivery("loja");
    expect(loja.config?.environments.find((e) => e.name === "prod")?.frozen).toBe(true);
    const web = await source.getDelivery("loja-web");
    expect(web.promotions.filter((p) => p.state === "open")).toHaveLength(1);
    const estoque = await source.getDelivery("relatorios");
    expect(estoque.config).toBeNull();
    expect(estoque.configError).toMatch(/hermes.yml/);
    const governance = await source.getGovernance();
    expect(governance.devMode).toBeNull();
    expect(governance.repoDevModeAllowed).toBe(true);
    expect(frota.config?.devMode?.expires).toBe("2027-02-28");
    expect((await source.getDelivery("estoque")).config?.devMode?.expires).toBe("2026-10-31");
  });
});
