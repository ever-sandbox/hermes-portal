import { describe, expect, it } from "vitest";
import { groupByTarget, summarizeOrg } from "@/features/policies/findings";
import { originLine, reportFreshness } from "@/features/policies/freshness";
import { mergePolicies } from "@/features/policies/merge";
import { parseCatalog, parseCompliance } from "@/lib/data/parse-policies";

const NOW = new Date("2026-12-04T12:00:00Z");
const BASE = {
  version: 1,
  gerado_em: "2026-12-01T00:00:00Z",
  org: "acme",
  valido_ate: "2026-12-08T00:00:00Z",
  coleta: { completa: true, motivo: null, repos_total: 2, repos_coletados: 2 },
  proveniencia: {
    engine: { versao: "0.33.0" },
    regras: { commit: "a".repeat(40), sha256: "b".repeat(64) },
    catalogo: { sha256: "c".repeat(64) },
  },
  regras: [] as unknown[],
};

function report(over: Record<string, unknown> = {}) {
  const { value } = parseCompliance(JSON.stringify({ ...BASE, ...over }));
  if (!value) throw new Error("relatório inválido");
  return value;
}

const labels = (over: Record<string, unknown>) => reportFreshness(report(over), NOW).labels;

describe("validade e coleta do relatório", () => {
  it("relatório em dia não avisa nada", () => {
    expect(reportFreshness(report(), NOW)).toEqual({ labels: [], warnings: [] });
    expect(reportFreshness(null, NOW).warnings).toEqual([]);
  });

  it("vencido, ilegível e antigo avisam", () => {
    expect(labels({ valido_ate: "2026-12-04T11:59:59Z" })).toEqual(["vencida"]);
    expect(labels({ valido_ate: "amanhã" })).toEqual(["vencida"]);
    expect(labels({ valido_ate: undefined })).toEqual(["sem validade"]);
  });

  it("coleta parcial ou ilegível nunca passa por completa", () => {
    const partial = { completa: false, motivo: "sem acesso", repos_total: 9, repos_coletados: 3 };
    const { warnings } = reportFreshness(report({ coleta: partial }), NOW);
    expect(warnings).toEqual(["A coleta foi parcial (3 de 9 repos). sem acesso"]);
    for (const coleta of ["x", {}, { completa: "true" }]) {
      expect(labels({ coleta })).toEqual(["coleta parcial"]);
    }
  });

  it("mostra com o que foi feito", () => {
    expect(originLine(report())).toBe(
      "Feita com engine v0.33.0, regras aaaaaaa, catálogo ccccccc.",
    );
    const edited = report({ proveniencia: { ...BASE.proveniencia, regras: { commit: null } } });
    expect(originLine(edited)).toContain("regras editadas (sem commit)");
    expect(originLine(report({ proveniencia: undefined }))).toBeNull();
  });
});

describe("achado a verificar", () => {
  const regras = [
    {
      id: "GOV-BR-001",
      status: "nao_conforme",
      achados: [
        { alvo: "repo loja", mensagem: "sem PR", status: "nao_conforme" },
        { alvo: "repo outro", mensagem: "não deu para ler", status: "a_verificar" },
      ],
    },
  ];
  const catalog = parseCatalog("regras:\n  - {id: GOV-BR-001, titulo: PR, nivel: DEVE}\n").value;
  const rows = catalog ? mergePolicies(catalog, report({ regras })) : [];

  it("não conta como violação", () => {
    expect(summarizeOrg(rows)).toMatchObject({ findings: 1, repos: 1 });
    expect(groupByTarget(rows).map((g) => g.target)).toEqual(["repo loja"]);
  });

  it("aparece na página da regra, identificado", () => {
    const shown = groupByTarget(rows, true).find((g) => g.target === "repo outro");
    expect(shown?.hits[0]?.messages).toEqual(["A verificar: não deu para ler"]);
  });
});
