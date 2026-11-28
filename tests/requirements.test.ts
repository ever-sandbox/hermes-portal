import { describe, expect, it } from "vitest";
import { isReady, pendingRequirements, validApprovals } from "@/features/delivery/requirements";
import { deriveDelivery } from "@/features/delivery/derive";
import type { EnvironmentConfig, PromotionPullRequest } from "@/lib/data/types";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const env = (over: Partial<EnvironmentConfig> = {}): EnvironmentConfig => ({
  name: "prod",
  promotesFrom: "homolog",
  automatic: false,
  production: true,
  smoke: false,
  approvers: [],
  acceptors: [],
  frozen: false,
  ...over,
});

const pr = (over: Partial<PromotionPullRequest> = {}): PromotionPullRequest => ({
  number: 1,
  title: "hermes: promover prod (abc1234)",
  url: "u",
  kind: "promotion",
  environment: "prod",
  sha7: "abc1234",
  candidate: null,
  state: "open",
  draft: false,
  author: "ana",
  createdAt: "2026-11-28T00:00:00Z",
  mergedAt: null,
  mergedBy: null,
  labels: [],
  approvals: [],
  hermesCi: "success",
  mergeState: "clean",
  autoMerge: false,
  targets: [],
  ...over,
});

describe("aprovação de produção", () => {
  it("o autor não conta; no modo dev, conta e a etiqueta vale", () => {
    const self = pr({ approvals: [{ user: "ana", via: "review", at: null }] });
    expect(validApprovals(self, env(), false)).toEqual([]);
    expect(validApprovals(self, env(), true)).toHaveLength(1);
    const label = pr({ approvals: [{ user: "ana", via: "label", at: null }] });
    expect(validApprovals(label, env(), false)).toEqual([]);
    expect(validApprovals(label, env(), true)).toHaveLength(1);
  });

  it("respeita a lista de aprovadores nominais", () => {
    const other = pr({ approvals: [{ user: "bia", via: "review", at: null }] });
    expect(validApprovals(other, env({ approvers: ["carla"] }), false)).toEqual([]);
    expect(validApprovals(other, env({ approvers: ["bia"] }), false)).toHaveLength(1);
    expect(validApprovals(other, env({ approvers: ["acme*plataforma"] }), false)).toHaveLength(1);
  });
});

describe("o que falta para o PR entrar", () => {
  it("homolog com CI verde só espera o merge", () => {
    const reqs = pendingRequirements(pr(), env({ name: "homolog", production: false }), false);
    expect(reqs.map((r) => r.id)).toEqual(["ci", "merge"]);
    expect(isReady(reqs)).toBe(true);
  });

  it("prod sem aprovação fica bloqueado e sugere a etiqueta no modo dev", () => {
    const reqs = pendingRequirements(pr({ hermesCi: "failure" }), env(), true);
    const approval = reqs.find((r) => r.id === "approval");
    expect(approval?.tone).toBe("bad");
    expect(approval?.detail).toMatch(/hermes:aprovado/);
    expect(isReady(reqs)).toBe(false);
  });

  it("congelado, conflito, rascunho e auto-merge", () => {
    const reqs = pendingRequirements(
      pr({ draft: true, mergeState: "conflict", autoMerge: true }),
      env({ production: false, frozen: true }),
      false,
    );
    expect(reqs.map((r) => [r.id, r.tone])).toEqual([
      ["ci", "ok"],
      ["draft", "warn"],
      ["frozen", "bad"],
      ["conflict", "bad"],
      ["merge", "ok"],
    ]);
    expect(pendingRequirements(pr({ hermesCi: "missing" }), null, false)[0]?.tone).toBe("warn");
  });

  it("fixtures: o PR aberto de homolog chega aos targets certos", async () => {
    const source = new FixtureSource("fixtures");
    const view = deriveDelivery(
      await source.listRuns("loja-web"),
      await source.getDelivery("loja-web"),
    );
    const homolog = view.environments[1];
    expect(homolog?.cells.map((c) => c.incoming?.number)).toEqual([46, 46]);
    expect(view.environments[0]?.cells.every((c) => c.incoming === null)).toBe(true);
  });
});
