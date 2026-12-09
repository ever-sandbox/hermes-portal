import { readFile } from "node:fs/promises";
import { strToU8, zipSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createReportSource } from "@/lib/data/source";
import { extractReportJson } from "@/lib/github/artifact";
import { readGitHubConfig } from "@/lib/github/config";
import { toReleases } from "@/lib/github/mappers";

describe("configuração do GitHub", () => {
  it("exige token e repositórios válidos", () => {
    expect(() => readGitHubConfig({ NODE_ENV: "test" })).toThrow(/HERMES_PORTAL_TOKEN/);
    expect(() => readGitHubConfig({ NODE_ENV: "test", HERMES_PORTAL_TOKEN: "t" })).toThrow(
      /HERMES_PORTAL_ORG_REPO/,
    );
    const orgOnly = {
      NODE_ENV: "test",
      HERMES_PORTAL_TOKEN: "t",
      HERMES_PORTAL_ORG_REPO: "acme/.github",
    } as const;
    expect(readGitHubConfig(orgOnly).repos).toEqual([]);
    expect(readGitHubConfig(orgOnly).access).toEqual([{ org: "acme", team: null }]);
    expect(() =>
      readGitHubConfig({ NODE_ENV: "test", HERMES_PORTAL_TOKEN: "t", HERMES_PORTAL_REPOS: "x" }),
    ).toThrow(/HERMES_PORTAL_REPOS/);
    expect(
      readGitHubConfig({
        NODE_ENV: "test",
        HERMES_PORTAL_TOKEN: "t",
        HERMES_PORTAL_REPOS: "acme/loja-web, acme/estoque",
      }).repos,
    ).toEqual(["acme/loja-web", "acme/estoque"]);
  });

  it("procura o hermes-org.yml em <owner>/.github, ou onde a variável mandar", () => {
    const env = {
      NODE_ENV: "test",
      HERMES_PORTAL_TOKEN: "t",
      HERMES_PORTAL_REPOS: "acme/a",
    } as const;
    expect(readGitHubConfig(env).orgRepo).toBe("acme/.github");
    expect(readGitHubConfig({ ...env, HERMES_PORTAL_ORG_REPO: "acme/gov" }).orgRepo).toBe(
      "acme/gov",
    );
    expect(() => readGitHubConfig({ ...env, HERMES_PORTAL_ORG_REPO: "x" })).toThrow();
  });
});

describe("fonte de dados", () => {
  it("usa fixtures por padrão e GitHub quando pedido", () => {
    expect(createReportSource({ NODE_ENV: "test" }).kind).toBe("fixtures");
    const github = createReportSource({
      NODE_ENV: "test",
      HERMES_PORTAL_SOURCE: "github",
      HERMES_PORTAL_TOKEN: "t",
      HERMES_PORTAL_REPOS: "acme/loja-web",
    });
    expect(github.kind).toBe("github");
    expect(() => createReportSource({ NODE_ENV: "test", HERMES_PORTAL_SOURCE: "s3" })).toThrow();
  });

  afterEach(() => vi.unstubAllGlobals());

  it("GitHubSource lista só os repositórios configurados (sem hermes-org.yml), sem rede", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        calls.push(String(input));
        return new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
      }),
    );
    const github = createReportSource({
      NODE_ENV: "test",
      HERMES_PORTAL_SOURCE: "github",
      HERMES_PORTAL_TOKEN: "t",
      HERMES_PORTAL_REPOS: "acme/loja-web",
    });
    expect(await github.listMonorepos()).toEqual([
      { name: "loja-web", repo: "acme/loja-web", description: null },
    ]);
    expect(await github.listRuns("outro")).toEqual([]);
    expect(calls.every((url) => url.includes("/repos/acme/.github/contents/hermes-org.yml"))).toBe(
      true,
    );
  });
});

describe("artefato hermes-report", () => {
  it("extrai o relatório do zip", async () => {
    const report = await readFile("fixtures/estoque/runs/7001.json", "utf-8");
    const zip = zipSync({ "hermes-report.json": strToU8(report), "outro.txt": strToU8("x") });
    expect(extractReportJson(zip)).toBe(report);
    expect(extractReportJson(zipSync({ "outro.txt": strToU8("x") }))).toBeNull();
  });
});

describe("mapeamento do GitHub", () => {
  it("ignora rascunhos de release", () => {
    const base = { name: null, published_at: null, prerelease: false, html_url: "u", body: null };
    const releases = toReleases([
      { ...base, tag_name: "v1", draft: false },
      { ...base, tag_name: "v2", draft: true },
    ]);
    expect(releases.map((r) => r.name)).toEqual(["v1"]);
  });
});
