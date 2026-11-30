import { afterEach, describe, expect, it, vi } from "vitest";
import { activeSection, crumbsFor } from "@/components/shell/nav";
import {
  groupByTarget,
  orgTargets,
  parseTarget,
  repoViolations,
  summarizeOrg,
  violationsOf,
} from "@/features/policies/findings";
import { withRows, type PoliciesState } from "@/features/policies/load";
import { monorepoPolicies, requireOrg, requireRepo } from "@/features/policies/pages";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

async function fixtureState(): Promise<PoliciesState> {
  const data = await new FixtureSource("fixtures").getPolicies();
  return { ...data, orgs: data.orgs.map(withRows) };
}

const yes = async () => true;
const no = async () => false;
const is404 = { digest: expect.stringContaining("404") };

describe("achados por alvo", () => {
  it("lê o tipo do alvo; fora do formato vira outro", () => {
    expect(parseTarget("repo loja")).toEqual({ kind: "repo", name: "loja" });
    expect(parseTarget("Time vendas web")).toEqual({ kind: "time", name: "vendas web" });
    expect(parseTarget("pacote ui-kit")).toEqual({ kind: "pacote", name: "ui-kit" });
    expect(parseTarget("—")).toEqual({ kind: "outro", name: "—" });
    expect(parseTarget("branch main")).toEqual({ kind: "outro", name: "branch main" });
  });

  it("agrupa por alvo e por regra, DEVE primeiro", async () => {
    const acme = (await fixtureState()).orgs[0]!;
    const loja = groupByTarget(acme.rows).find((g) => g.target === "repo loja")!;
    expect(loja.hits.map((h) => [h.rule.id, h.rule.level])).toEqual([
      ["GOV-BR-001", "DEVE"],
      ["GOV-IAM-002", "DEVE"],
      ["GOV-REPO-001", "DEVE"],
      ["GOV-ACT-002", "DEVERIA"],
    ]);
    expect(loja.findings).toBe(4);
  });

  it("repositórios do pior para o melhor, com contagem por nível", async () => {
    const acme = (await fixtureState()).orgs[0]!;
    const repos = repoViolations(acme.rows);
    expect(repos.map((r) => r.name)).toEqual(["loja", "velho-app", "frota", "estoque", "loja-web"]);
    expect(repos[0]?.levels).toEqual({ DEVE: 3, DEVERIA: 1, PODE: 0 });
    expect(violationsOf(acme.rows, "LOJA")?.name).toBe("loja");
    expect(violationsOf(acme.rows, "relatorios")).toBeNull();
  });

  it("alvos fora de repositório: org, times e pacotes", async () => {
    const acme = (await fixtureState()).orgs[0]!;
    expect(orgTargets(acme.rows).map((g) => g.target)).toEqual([
      "org acme",
      "time vendas",
      "pacote ui-kit",
    ]);
    const summary = summarizeOrg(acme.rows);
    expect(summary.repos).toBe(5);
    expect(summary.findings).toBe(15);
    expect(summary.counts.nao_conforme).toBe(7);
  });
});

describe("rotas de políticas por org", () => {
  it("seção ativa e migalhas", () => {
    expect(activeSection("/politicas/acme/repos/loja")).toBe("politicas");
    expect(crumbsFor("/politicas/acme")).toEqual([
      { label: "Políticas", href: "/politicas" },
      { label: "acme", href: "/politicas/acme" },
    ]);
    expect(crumbsFor("/politicas/acme/repos/loja").at(-1)).toEqual({
      label: "loja",
      href: "/politicas/acme/repos/loja",
    });
    expect(crumbsFor("/politicas/acme-labs/regras/GOV-BR-001").map((c) => c.label)).toEqual([
      "Políticas",
      "acme-labs",
      "Regras",
      "GOV-BR-001",
    ]);
  });

  it("sem flag/admin: 404 antes de ler qualquer dado", async () => {
    const load = vi.fn(fixtureState);
    await expect(requireOrg("acme", { check: no, load })).rejects.toMatchObject(is404);
    await expect(requireRepo("acme", "loja", { check: no, load })).rejects.toMatchObject(is404);
    expect(load).not.toHaveBeenCalled();
  });

  it("admin com a flag: org (sem diferenciar caixa); org desconhecida é 404", async () => {
    const page = await requireOrg("ACME", { check: yes, load: fixtureState });
    expect(page.org.org).toBe("acme");
    await expect(requireOrg("outra", { check: yes, load: fixtureState })).rejects.toMatchObject(
      is404,
    );
  });

  it("repositório: violações, link do monorepo e nome inválido 404", async () => {
    const monorepo = vi.fn(async () => "/monorepos/loja");
    const deps = { check: yes, load: fixtureState, monorepo };
    const page = await requireRepo("acme", "loja", deps);
    expect(page.violations?.hits).toHaveLength(4);
    expect(page.monorepoHref).toBe("/monorepos/loja");
    expect(monorepo).toHaveBeenCalledWith("acme", "loja");
    const clean = await requireRepo("acme", "relatorios", deps);
    expect(clean.violations).toBeNull();
    await expect(requireRepo("acme", "..%2Fx", deps)).rejects.toMatchObject(is404);
  });

  describe("páginas sem a flag", () => {
    afterEach(() => vi.unstubAllEnvs());

    it("cada rota nova responde 404", async () => {
      vi.stubEnv("HERMES_PORTAL_POLICIES_ENABLED", "");
      await expect(requireOrg("acme")).rejects.toMatchObject(is404);
      await expect(requireRepo("acme", "loja")).rejects.toMatchObject(is404);
      expect(await monorepoPolicies("acme/loja")).toBeNull();
    });
  });
});

describe("painel de políticas no monorepo", () => {
  it("sem flag/admin não aparece nem lê os dados", async () => {
    const load = vi.fn(fixtureState);
    expect(await monorepoPolicies("acme/loja", { check: no, load })).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it("com flag e admin: violações do repo na org dele", async () => {
    const data = await monorepoPolicies("acme/loja", { check: yes, load: fixtureState });
    expect(data).toMatchObject({ org: "acme", repo: "loja", audited: true });
    expect(data?.violations?.hits).toHaveLength(4);
    const other = await monorepoPolicies("outra/loja", { check: yes, load: fixtureState });
    expect(other).toEqual({ org: "outra", repo: "loja", audited: false, violations: null });
  });
});
