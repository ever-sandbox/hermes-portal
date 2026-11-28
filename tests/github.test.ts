import { readFile } from "node:fs/promises";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createReportSource } from "@/lib/data";
import { extractReportJson } from "@/lib/github/artifact";
import { readGitHubConfig } from "@/lib/github/config";
import { toDeployment, toReleases } from "@/lib/github/mappers";

describe("configuração do GitHub", () => {
  it("exige token e repositórios válidos", () => {
    expect(() => readGitHubConfig({ NODE_ENV: "test" })).toThrow(/HERMES_PORTAL_TOKEN/);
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

  it("GitHubSource lista só os repositórios configurados, sem rede", async () => {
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
  it("ignora rascunhos de release e normaliza estados", () => {
    const base = { name: null, published_at: null, prerelease: false, html_url: "u", body: null };
    const releases = toReleases([
      { ...base, tag_name: "v1", draft: false },
      { ...base, tag_name: "v2", draft: true },
    ]);
    expect(releases.map((r) => r.name)).toEqual(["v1"]);
    const raw = { id: 1, environment: "dev", sha: "a", ref: "main", created_at: "t" };
    expect(toDeployment(raw, { state: "weird" }).state).toBe("unknown");
    expect(toDeployment(raw, undefined).url).toBeNull();
  });
});
