import { describe, expect, it } from "vitest";
import { deriveDelivery } from "@/features/delivery/derive";
import { pendingItems } from "@/features/delivery/PendingPromotions";
import { pendingRequirements } from "@/features/delivery/requirements";
import { attentionItems, inScope, teamScope } from "@/features/monorepos/attention";
import type { MonorepoData } from "@/features/monorepos/load";
import { deriveCandidates } from "@/features/releases/candidates";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");
const view = async (name: string) =>
  deriveDelivery(await source.listRuns(name), await source.getDelivery(name));

describe("candidatas", () => {
  it("em prod, reprovada e quem aceitou (loja-web)", async () => {
    const web = await view("loja-web");
    expect(web.candidates.map((c) => [c.number, c.state, c.pr?.number])).toEqual([
      [2, "rejected", 43],
      [1, "in-prod", 39],
    ]);
    const live = web.candidates[1];
    expect(live?.acceptedBy).toEqual(["bia-qa"]);
    expect(live?.prodPr?.number).toBe(41);
    const prod = web.environments.find((e) => e.config.name === "prod");
    expect(prod?.cells.every((c) => c.candidate?.number === 1)).toBe(true);
    expect(web.environments[0]?.cells.every((c) => c.candidate === null)).toBe(true);
  });

  it("aberta aguardando aceite com o checklist ACE001 (frota)", async () => {
    const frota = await view("frota");
    const open = frota.candidates[0];
    expect(open).toMatchObject({ number: 1, state: "awaiting", acceptedBy: [] });
    expect(open?.targets).toHaveLength(3);
    const configs = frota.environments.map((e) => e.config);
    const [item] = pendingItems("frota", frota.pending, configs, frota.candidates);
    expect(item?.pr.targets).toEqual(["app-motorista", "rastreio-api", "roteirizador"]);
    const reqs = pendingRequirements(item!.pr, item!.env, false);
    expect(reqs.map((r) => [r.id, r.tone])).toEqual([
      ["ci", "bad"],
      ["acceptance", "bad"],
      ["merge", "warn"],
    ]);
    expect(pendingRequirements(item!.pr, item!.env, true)[1]?.detail).toMatch(/hermes:aprovado/);
  });

  it("substituída, aceita sem registro e liberada", () => {
    const pr = (
      number: number,
      state: "open" | "merged" | "closed",
      createdAt: string,
      labels: string[] = [],
    ) => ({
      number,
      title: "",
      url: "u",
      kind: "candidate" as const,
      environment: "prod",
      sha7: null,
      candidate: 1,
      state,
      draft: false,
      author: "bot",
      createdAt,
      mergedAt: null,
      mergedBy: null,
      labels,
      approvals: [{ user: "ana", via: "review" as const, at: null }],
      hermesCi: "success" as const,
      mergeState: "clean" as const,
      autoMerge: false,
      targets: [],
    });
    const manifest = {
      number: 1,
      from: "homolog",
      to: "prod",
      commit: null,
      targets: [{ target: "api", image: null, digest: "sha256:a", version: "1.2.0" }],
      merged: true,
      prNumber: 3,
    };
    const data = {
      ...EMPTY_DELIVERY,
      promotions: [pr(3, "merged", "2"), pr(2, "closed", "1", ["hermes:substituido"])],
      candidates: [manifest],
    };
    const states = (d: typeof data, digest: string | null) =>
      deriveCandidates(d, () => digest).map((c) => c.state);
    expect(states(data, null)).toEqual(["accepted", "superseded"]);
    const rejected = { ...data, promotions: [pr(3, "merged", "2"), pr(2, "closed", "1")] };
    expect(states(rejected, null)).toEqual(["accepted", "rejected"]);
    expect(deriveCandidates(data, () => null)[0]?.acceptedBy).toEqual(["ana"]);
    const accepted = {
      ...data,
      acceptances: [
        {
          number: 1,
          result: "aceita",
          manifestSha256: null,
          pr: 3,
          acceptedBy: ["bia"],
          prodPrNumber: null,
        },
      ],
    };
    expect(states(accepted, "sha256:a")[0]).toBe("in-prod");
    expect(states(accepted, "sha256:b")[0]).toBe("released");
  });
});

describe("origem do overlay como fonte do build", () => {
  it("usa hermes-origem.yaml antes da busca nos relatórios", async () => {
    const web = await view("loja-web");
    const dev = web.environments[0]?.cells[0];
    expect(dev?.origin?.commit).toMatch(/^d400c7e/);
    expect(dev?.build?.id).toBe("9003");
    expect(dev?.buildSha).toMatch(/^d400c7e/);
    const frota = await view("frota");
    expect(frota.environments[0]?.cells.every((c) => c.signed === true)).toBe(true);
  });
});

describe("painel de atenção da página de monorepos", () => {
  const data = async (name: string, team: string) =>
    ({
      monorepo: { name },
      team: { slug: team, name: team },
      delivery: await view(name),
    }) as unknown as MonorepoData;

  it("junta PRs pendentes e só as candidatas que ainda pedem ação", async () => {
    const all = [await data("frota", "logistica"), await data("loja-web", "vendas")];
    const { pending, candidates } = attentionItems(all);
    expect(candidates.map((c) => [c.monorepo, c.number, c.state])).toEqual([
      ["frota", 1, "awaiting"],
    ]);
    expect(pending.some((p) => p.monorepo === "frota")).toBe(true);
    expect(inScope(all, ["vendas"]).map((m) => m.monorepo.name)).toEqual(["loja-web"]);
    expect(inScope(all, [])).toHaveLength(2);
  });

  it("escopo: o filtro da URL manda; sem ele, os times de quem está vendo", () => {
    expect(teamScope(["vendas"], ["logistica"])).toEqual(["vendas"]);
    expect(teamScope([], ["logistica"])).toEqual(["logistica"]);
    expect(teamScope([], [])).toEqual([]);
  });
});
