import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyPolicyFilters,
  countByStatus,
  groupByDomain,
  mergePolicies,
  parsePolicyFilters,
  policyFilterHref,
} from "@/features/policies/merge";
import { parseCatalog, parseCompliance } from "@/lib/data/parse-policies";
import { readPoliciesDir } from "@/lib/data/policies-dir";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const CATALOG = `
version: 1
politica: {codigo: POL-ACME-GH-001, titulo: Política de uso do GitHub, versao: "1.0", data: 2026-11-16}
dominios:
  - {id: REPO, nome: Repositórios}
  - {id: IAM, nome: Identidade e acesso}
regras:
  - id: GOV-REPO-001
    dominio: REPO
    titulo: Padrão de nomenclatura
    nivel: DEVE
    porque: Saber de quem é o repo.
    texto: Nome no padrão.
    verificacao: Regex.
    escopo: repo
    modo: {atual: auditar, alvo: impor}
    checagem: repo_nome
  - id: GOV-IAM-001
    dominio: IAM
    titulo: SSO
    nivel: TALVEZ
    escopo: enterprise
    modo: {atual: auditar}
    checagem: null
  - {id: invalido, titulo: sem padrão}
  - "texto solto"
  - id: GOV-XYZ-009
    titulo: Domínio não declarado
`;

const REPORT = JSON.stringify({
  version: 1,
  gerado_em: "2026-11-30T12:00:00Z",
  org: "acme",
  politica: { codigo: "POL-ACME-GH-001", versao: "1.0" },
  regras: [
    {
      id: "GOV-REPO-001",
      status: "nao_conforme",
      motivo: null,
      achados: [{ alvo: "repo z", mensagem: "fora" }, { alvo: "repo a", mensagem: "fora" }, "lixo"],
    },
    { id: "GOV-IAM-001", status: "talvez", achados: [] },
    { id: "GOV-OLD-001", status: "conforme", achados: [] },
  ],
});

describe("parseCatalog", () => {
  it("lê política, domínios e regras válidas, ordenadas por id", () => {
    const { value, error } = parseCatalog(CATALOG);
    expect(error).toBeNull();
    expect(value?.policy).toEqual({
      code: "POL-ACME-GH-001",
      title: "Política de uso do GitHub",
      version: "1.0",
      date: "2026-11-16",
    });
    expect(value?.domains.map((d) => d.id)).toEqual(["REPO", "IAM"]);
    expect(value?.rules.map((r) => r.id)).toEqual(["GOV-IAM-001", "GOV-REPO-001", "GOV-XYZ-009"]);
    const repo = value?.rules.find((r) => r.id === "GOV-REPO-001");
    expect(repo).toMatchObject({
      level: "DEVE",
      scope: "repo",
      mode: { current: "auditar", target: "impor" },
      check: "repo_nome",
    });
  });

  it("campos inválidos viram null; domínio sai do id quando falta", () => {
    const rules = parseCatalog(CATALOG).value?.rules ?? [];
    const iam = rules.find((r) => r.id === "GOV-IAM-001");
    expect(iam).toMatchObject({ level: null, check: null, mode: { target: null }, why: null });
    expect(rules.find((r) => r.id === "GOV-XYZ-009")?.domain).toBe("XYZ");
  });

  it("YAML quebrado, sem regras ou de outra versão vira erro, sem lançar", () => {
    expect(parseCatalog("regras: [").error).toMatch(/catalogo.yml inválido/);
    expect(parseCatalog("version: 1\npolitica: {}").error).toMatch(/sem a lista regras/);
    expect(parseCatalog("version: 2\nregras: []").error).toMatch(/version 2/);
    expect(parseCatalog("").value).toBeNull();
  });
});

describe("parseCompliance", () => {
  it("lê regras, ordena achados por alvo e trata status desconhecido", () => {
    const { value, error } = parseCompliance(REPORT);
    expect(error).toBeNull();
    expect(value?.generatedAt).toBe("2026-11-30T12:00:00Z");
    expect(value?.org).toBe("acme");
    const repo = value?.rules.find((r) => r.id === "GOV-REPO-001");
    expect(repo?.findings.map((f) => f.target)).toEqual(["repo a", "repo z"]);
    const iam = value?.rules.find((r) => r.id === "GOV-IAM-001");
    expect(iam?.status).toBe("a_verificar");
    expect(iam?.reason).toMatch(/status desconhecido/);
  });

  it("JSON inválido ou sem regras vira erro", () => {
    expect(parseCompliance("{").error).toMatch(/conformidade.json inválido/);
    expect(parseCompliance("[]").error).toMatch(/sem a lista regras/);
    expect(parseCompliance('{"version": 3, "regras": []}').error).toMatch(/version 3/);
  });
});

describe("catálogo + relatório", () => {
  const catalog = parseCatalog(CATALOG).value!;
  const report = parseCompliance(REPORT).value!;

  it("regra do catálogo sem resultado vira a_verificar 'sem auditoria'", () => {
    const rows = mergePolicies(catalog, report);
    const missing = rows.find((r) => r.id === "GOV-XYZ-009");
    expect(missing).toMatchObject({
      status: "a_verificar",
      reason: "sem auditoria",
      audited: false,
    });
    expect(rows.find((r) => r.id === "GOV-REPO-001")?.findings).toHaveLength(2);
    // Regra só do relatório (removida do catálogo) não aparece.
    expect(rows.some((r) => r.id === "GOV-OLD-001")).toBe(false);
  });

  it("sem relatório, tudo fica sem auditoria", () => {
    const rows = mergePolicies(catalog, null);
    expect(countByStatus(rows)).toEqual({
      conforme: 0,
      nao_conforme: 0,
      parcial: 0,
      a_verificar: 3,
      nao_aplicavel: 0,
    });
  });

  it("agrupa na ordem dos domínios do catálogo; domínio não declarado no fim", () => {
    const groups = groupByDomain(mergePolicies(catalog, report), catalog.domains);
    expect(groups.map((g) => g.domain.name)).toEqual([
      "Repositórios",
      "Identidade e acesso",
      "XYZ",
    ]);
  });

  it("filtra por status e domínio pela query", () => {
    const rows = mergePolicies(catalog, report);
    const filters = parsePolicyFilters({ status: "nao_conforme", dominio: "repo" });
    expect(filters).toEqual({ status: "nao_conforme", domain: "REPO" });
    expect(applyPolicyFilters(rows, filters).map((r) => r.id)).toEqual(["GOV-REPO-001"]);
    expect(parsePolicyFilters({ status: "x", dominio: "../" })).toEqual({
      status: null,
      domain: null,
    });
    expect(policyFilterHref(filters, { status: "nao_conforme" })).toBe("/politicas?dominio=REPO");
    expect(policyFilterHref({ status: null, domain: null }, { status: "conforme" })).toBe(
      "/politicas?status=conforme",
    );
  });
});

describe("leitura da pasta de políticas", () => {
  it("sem pasta: vazio, sem erro (a página explica como configurar)", async () => {
    expect(await readPoliciesDir(null)).toEqual({
      catalog: null,
      compliance: null,
      source: null,
      error: null,
    });
  });

  it("pasta sem catálogo avisa; só com catálogo mostra o catálogo", async () => {
    const dir = await mkdtemp(join(tmpdir(), "politicas-"));
    expect((await readPoliciesDir(dir)).error).toMatch(/catalogo.yml não encontrado/);
    await writeFile(join(dir, "catalogo.yml"), CATALOG);
    const data = await readPoliciesDir(dir);
    expect(data.catalog?.rules).toHaveLength(3);
    expect(data.compliance).toBeNull();
    expect(data.error).toBeNull();
    await writeFile(join(dir, "conformidade.json"), "{");
    const broken = await readPoliciesDir(dir);
    expect(broken.catalog).not.toBeNull();
    expect(broken.error).toMatch(/conformidade.json inválido/);
  });

  it("fixtures: catálogo acme com relatório e uma regra sem auditoria", async () => {
    const data = await new FixtureSource("fixtures").getPolicies();
    expect(data.error).toBeNull();
    expect(data.catalog?.policy.code).toBe("POL-ACME-GH-001");
    expect(data.catalog?.rules.length).toBeGreaterThanOrEqual(12);
    const rows = mergePolicies(data.catalog!, data.compliance);
    expect(rows.find((r) => r.id === "GOV-LCY-004")?.reason).toBe("sem auditoria");
    expect(rows.some((r) => r.scope === "enterprise" && r.status === "a_verificar")).toBe(true);
  });

  it("HERMES_PORTAL_POLICIES_DIR troca os exemplos na fonte fixtures", async () => {
    const dir = await mkdtemp(join(tmpdir(), "politicas-"));
    await writeFile(join(dir, "catalogo.yml"), CATALOG);
    const data = await new FixtureSource("fixtures", dir).getPolicies();
    expect(data.source).toBe(dir);
    expect(data.catalog?.rules).toHaveLength(3);
  });
});
