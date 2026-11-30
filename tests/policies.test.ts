import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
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
    const base = "/politicas/acme/regras";
    expect(policyFilterHref(base, filters, { status: "nao_conforme" })).toBe(
      `${base}?dominio=REPO`,
    );
    expect(policyFilterHref(base, { status: null, domain: null }, { status: "conforme" })).toBe(
      `${base}?status=conforme`,
    );
  });
});

async function folder(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "politicas-"));
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(dir, dirname(path)), { recursive: true });
    await writeFile(join(dir, path), content);
  }
  return dir;
}

const reportOf = (org: string) => REPORT.replace('"org":"acme"', `"org":"${org}"`);

describe("leitura da pasta de políticas", () => {
  it("sem pasta: vazio, sem erro (a página explica como configurar)", async () => {
    expect(await readPoliciesDir(null)).toEqual({
      catalog: null,
      orgs: [],
      source: null,
      error: null,
    });
  });

  it("pasta vazia avisa; só com catálogo padrão não há orgs", async () => {
    const dir = await folder({});
    expect((await readPoliciesDir(dir)).error).toMatch(/catalogo.yml não encontrado/);
    await writeFile(join(dir, "catalogo.yml"), CATALOG);
    const data = await readPoliciesDir(dir);
    expect(data.catalog?.rules).toHaveLength(3);
    expect(data.orgs).toEqual([]);
    expect(data.error).toBeNull();
    expect(await readPoliciesDir(join(dir, "nao-existe"))).toMatchObject({ orgs: [] });
  });

  it("layout por org: catálogo padrão, catálogo próprio e pasta inválida ignorada", async () => {
    const own = CATALOG.replace("POL-ACME-GH-001", "POL-LABS-001").replace(
      /  - id: GOV-XYZ-009\n    titulo: Domínio não declarado\n/,
      "",
    );
    const dir = await folder({
      "catalogo.yml": CATALOG,
      "acme/conformidade.json": reportOf("acme"),
      "labs/catalogo.yml": own,
      "labs/conformidade.json": reportOf("labs"),
      "só-catalogo/conformidade.json": reportOf("x"),
      ".git/conformidade.json": reportOf("y"),
      "-traco/conformidade.json": reportOf("z"),
      "vazia/LEIA.md": "nada",
    });
    const data = await readPoliciesDir(dir);
    expect(data.error).toBeNull();
    expect(data.orgs.map((o) => o.org)).toEqual(["acme", "labs"]);
    const [acme, labs] = data.orgs;
    expect(acme).toMatchObject({ ownCatalog: false, error: null });
    expect(acme?.catalog?.policy.code).toBe("POL-ACME-GH-001");
    expect(acme?.compliance?.org).toBe("acme");
    expect(labs).toMatchObject({ ownCatalog: true });
    expect(labs?.catalog?.policy.code).toBe("POL-LABS-001");
    expect(labs?.catalog?.rules).toHaveLength(2);
  });

  it("conformidade.json na raiz vale como a org do campo org; a pasta da org ganha", async () => {
    const dir = await folder({ "catalogo.yml": CATALOG, "conformidade.json": REPORT });
    const data = await readPoliciesDir(dir);
    expect(data.orgs.map((o) => [o.org, o.compliance?.generatedAt])).toEqual([
      ["acme", "2026-11-30T12:00:00Z"],
    ]);
    const newer = REPORT.replace("2026-11-30T12:00:00Z", "2026-12-01T00:00:00Z");
    await mkdir(join(dir, "acme"));
    await writeFile(join(dir, "acme", "conformidade.json"), newer);
    const both = await readPoliciesDir(dir);
    expect(both.orgs).toHaveLength(1);
    expect(both.orgs[0]?.compliance?.generatedAt).toBe("2026-12-01T00:00:00Z");
  });

  it("erros ficam na org (ou no topo) sem lançar", async () => {
    const dir = await folder({
      "acme/conformidade.json": "{",
      "labs/catalogo.yml": "regras: [",
      "conformidade.json": JSON.stringify({ version: 1, regras: [] }),
    });
    const data = await readPoliciesDir(dir);
    expect(data.error).toMatch(/da raiz sem um campo org/);
    const [acme, labs] = data.orgs;
    expect(acme?.catalog).toBeNull();
    expect(acme?.error).toMatch(/sem catalogo.yml/);
    expect(labs?.error).toMatch(/catalogo.yml inválido/);
    await writeFile(join(dir, "catalogo.yml"), CATALOG);
    const fixed = await readPoliciesDir(dir);
    expect(fixed.orgs[0]?.catalog).not.toBeNull();
    expect(fixed.orgs[0]?.error).toMatch(/conformidade.json inválido/);
  });

  it("fixtures: acme (catálogo padrão) e acme-labs (catálogo próprio)", async () => {
    const data = await new FixtureSource("fixtures").getPolicies();
    expect(data.error).toBeNull();
    expect(data.orgs.map((o) => [o.org, o.ownCatalog, o.error])).toEqual([
      ["acme", false, null],
      ["acme-labs", true, null],
    ]);
    const acme = data.orgs[0]!;
    expect(acme.catalog?.rules.length).toBeGreaterThanOrEqual(12);
    const rows = mergePolicies(acme.catalog!, acme.compliance);
    expect(rows.find((r) => r.id === "GOV-LCY-004")?.reason).toBe("sem auditoria");
    expect(rows.some((r) => r.scope === "enterprise" && r.status === "a_verificar")).toBe(true);
    expect(data.orgs[1]?.catalog?.policy.code).toBe("POL-ACME-LABS-GH-001");
  });

  it("HERMES_PORTAL_POLICIES_DIR troca os exemplos na fonte fixtures", async () => {
    const dir = await folder({ "catalogo.yml": CATALOG, "acme/conformidade.json": REPORT });
    const data = await new FixtureSource("fixtures", dir).getPolicies();
    expect(data.source).toBe(dir);
    expect(data.orgs[0]?.catalog?.rules).toHaveLength(3);
  });
});
