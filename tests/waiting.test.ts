import { describe, expect, it } from "vitest";
import { deriveDelivery } from "@/features/delivery/derive";
import { versionMatrix } from "@/features/promotion/matrix";
import { listed, waitingFor, type WaitingViewer } from "@/features/promotion/waiting";
import type { EnvironmentConfig, PromotionPullRequest } from "@/lib/data/types";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

function env(over: Partial<EnvironmentConfig> = {}): EnvironmentConfig {
  return {
    name: "prod",
    promotesFrom: "homolog",
    automatic: false,
    production: true,
    smoke: false,
    approvers: ["carla"],
    acceptors: [],
    frozen: false,
    ...over,
  };
}

function pr(over: Partial<PromotionPullRequest> = {}): PromotionPullRequest {
  return {
    number: 7,
    title: "hermes: promover prod (abc1234)",
    url: "https://x",
    kind: "promotion",
    environment: "prod",
    sha7: "abc1234",
    candidate: null,
    state: "open",
    draft: false,
    author: "bot",
    createdAt: "2026-12-08T00:00:00Z",
    mergedAt: null,
    mergedBy: null,
    labels: [],
    approvals: [],
    hermesCi: "success",
    mergeState: "clean",
    autoMerge: false,
    targets: [],
    ...over,
  };
}

const viewer = (login: string, over: Partial<WaitingViewer> = {}): WaitingViewer => ({
  login,
  canWrite: false,
  teams: new Set(),
  ...over,
});

describe("esperando você", () => {
  it("aprovação de produção: só quem está em aprovadores (login ou time)", () => {
    expect(waitingFor(pr(), env(), viewer("Carla"), false)).toBe("approval");
    expect(waitingFor(pr(), env(), viewer("bia"), false)).toBeNull();
    const team = env({ approvers: ["acme*plataforma"] });
    expect(
      waitingFor(pr(), team, viewer("bia", { teams: new Set(["acme*plataforma"]) }), false),
    ).toBe("approval");
    expect(listed([], viewer("qualquer"))).toBe(true);
  });

  it("o autor não aprova o próprio PR, exceto no modo dev", () => {
    expect(waitingFor(pr({ author: "carla" }), env(), viewer("carla"), false)).toBeNull();
    expect(waitingFor(pr({ author: "carla" }), env(), viewer("carla"), true)).toBe("approval");
  });

  it("aceite da candidata: quem está em aceite (vazio usa aprovadores)", () => {
    const candidate = pr({ kind: "candidate", candidate: 2 });
    expect(waitingFor(candidate, env({ acceptors: ["bia"] }), viewer("bia"), false)).toBe(
      "acceptance",
    );
    expect(waitingFor(candidate, env({ acceptors: ["bia"] }), viewer("carla"), false)).toBeNull();
    expect(waitingFor(candidate, env(), viewer("carla"), false)).toBe("acceptance");
  });

  it("merge manual com tudo pronto: quem escreve", () => {
    const homolog = env({ name: "homolog", production: false, approvers: [] });
    const open = pr({ environment: "homolog" });
    expect(waitingFor(open, homolog, viewer("bia", { canWrite: true }), false)).toBe("merge");
    expect(waitingFor(open, homolog, viewer("bia"), false)).toBeNull();
    expect(
      waitingFor(open, { ...homolog, automatic: true }, viewer("bia", { canWrite: true }), false),
    ).toBeNull();
    expect(
      waitingFor(
        { ...open, hermesCi: "failure" },
        homolog,
        viewer("bia", { canWrite: true }),
        false,
      ),
    ).toBeNull();
    const approved = pr({ approvals: [{ user: "carla", via: "review", at: null }] });
    expect(waitingFor(approved, env(), viewer("carla", { canWrite: true }), false)).toBe("merge");
  });

  it("PR fechado, rascunho ou sem login: nada", () => {
    expect(waitingFor(pr({ state: "merged" }), env(), viewer("carla"), false)).toBeNull();
    expect(waitingFor(pr({ draft: true }), env(), viewer("carla"), false)).toBeNull();
    expect(waitingFor(pr(), env(), null, false)).toBeNull();
  });

  it("matriz marca a célula do PR a caminho", async () => {
    const source = new FixtureSource("fixtures");
    const view = deriveDelivery(
      await source.listRuns("loja-web"),
      await source.getDelivery("loja-web"),
    );
    const rows = versionMatrix(view, undefined, (p) => (p.number === 46 ? "merge" : null));
    const waiting = rows.flatMap((r) => r.cells).filter((c) => c.waiting);
    expect(waiting.length).toBeGreaterThan(0);
    expect(waiting.every((c) => c.environment === "homolog" && c.incoming?.number === 46)).toBe(
      true,
    );
    expect(
      versionMatrix(view)
        .flatMap((r) => r.cells)
        .some((c) => c.waiting),
    ).toBe(false);
  });
});
