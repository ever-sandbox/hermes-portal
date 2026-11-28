import type { Octokit } from "@octokit/rest";
import { describe, expect, it } from "vitest";
import { FixtureSource } from "@/lib/fixtures/fixture-source";
import { buildTeams, readTeams, teamsErrorReason } from "@/lib/github/teams";

/** Octokit falso: só o que readTeams usa (paginate + rotas de times). */
function fakeOctokit(teams: unknown, reposByTeam: Record<string, string[]> = {}): Octokit {
  const list = Symbol("list");
  const repos = Symbol("repos");
  return {
    rest: { teams: { list, listReposInOrg: repos } },
    paginate: async (route: symbol, params: { team_slug?: string }) => {
      if (route === list) {
        if (teams instanceof Error) throw teams;
        return teams;
      }
      return (reposByTeam[params.team_slug ?? ""] ?? []).map((full_name) => ({ full_name }));
    },
  } as unknown as Octokit;
}

const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

describe("times da org no GitHub", () => {
  it("mapeia times para os monorepos configurados, ignorando os demais", () => {
    const teams = buildTeams(
      "acme",
      [
        { team: { slug: "vendas", name: "Vendas" }, repos: ["ACME/loja", "acme/outro"] },
        { team: { slug: "vazio", name: "Vazio" }, repos: ["acme/outro"] },
      ],
      ["acme/loja"],
      false,
    );
    expect(teams).toEqual([{ slug: "vendas", name: "Vendas", monorepos: ["acme/loja"] }]);
    expect(
      buildTeams(
        "Acme",
        [{ team: { slug: "x", name: "X" }, repos: ["acme/loja"] }],
        ["acme/loja"],
        true,
      )[0]?.slug,
    ).toBe("acme-x");
  });

  it("explica por que não leu os times", () => {
    expect(teamsErrorReason("acme", httpError(403))).toMatch(/Members: read/);
    expect(teamsErrorReason("acme", httpError(404))).toMatch(/não é uma organização/);
    expect(teamsErrorReason("acme", new Error("boom"))).toMatch(/boom/);
  });

  it("usa os times do GitHub quando cobrem os repos", async () => {
    const octokit = fakeOctokit([{ slug: "vendas", name: "Vendas" }], { vendas: ["acme/loja"] });
    const directory = await readTeams(octokit, ["acme/loja"], "fixtures/teams.json");
    expect(directory).toMatchObject({ origin: "github", notice: null });
    expect(directory.teams[0]?.monorepos).toEqual(["acme/loja"]);
  });

  it("sem permissão ou sem times, cai no arquivo e diz por quê", async () => {
    const denied = await readTeams(
      fakeOctokit(httpError(403)),
      ["acme/loja"],
      "fixtures/teams.json",
    );
    expect(denied.origin).toBe("file");
    expect(denied.notice).toMatch(/HTTP 403.*Usando fixtures\/teams.json/);
    const none = await readTeams(fakeOctokit([]), ["acme/loja"], "nao-existe.json");
    expect(none).toMatchObject({ origin: "none", teams: [] });
    expect(none.notice).toMatch(/acme não tem times/);
    const other = fakeOctokit([{ slug: "x", name: "X" }], { x: ["acme/outro"] });
    expect((await readTeams(other, ["acme/loja"], "nao-existe.json")).notice).toMatch(
      /nenhum time de acme/,
    );
  });

  it("fixtures declaram a origem dos times", async () => {
    expect((await new FixtureSource("fixtures").listTeams()).origin).toBe("file");
    expect((await new FixtureSource("nao-existe").listTeams()).origin).toBe("none");
  });
});
