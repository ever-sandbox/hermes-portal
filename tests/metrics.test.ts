import { readFile } from "node:fs/promises";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  duration,
  median,
  p90,
  percent,
  perWeek,
  wouldBlockLine,
  wouldBlockTotal,
} from "@/features/metrics/derive";
import { parseMetrics, type Metrics } from "@/lib/data/metrics";
import { FixtureSource } from "@/lib/fixtures/fixture-source";
import { readZipJson } from "@/lib/github/artifact";
import { latestMetricsArtifact, MetricsReader } from "@/lib/github/insights";

const source = new FixtureSource("fixtures");

async function fixture(): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile("fixtures/loja-web/metricas.json", "utf-8"));
}

function ok(data: unknown): Metrics {
  const parsed = parseMetrics(data);
  if (!parsed.ok) throw new Error(parsed.reason);
  return parsed.metrics;
}

describe("hermes-metricas.json: validação defensiva", () => {
  it("lê o contrato versao 1 (exemplo)", async () => {
    const metrics = ok(await fixture());
    expect(metrics.repositorio).toBe("acme/loja-web");
    expect(metrics.dora.lead_time).toMatchObject({ mediana: 49.8, unidade: "horas" });
    expect(metrics.trunk.teriam_bloqueado).toEqual({ TBD001: 1, TBD002: 1, TBD003: 1 });
    expect(metrics.mudancas[0]?.teria_bloqueado).toEqual([]);
    expect(metrics.producao_eventos.map((e) => e.tipo)).toContain("hotfix");
  });

  it("null fica null (não se sabe), nunca vira zero", async () => {
    const metrics = ok(JSON.parse(await readFile("fixtures/frota/metricas.json", "utf-8")));
    expect(metrics.trunk.branch_idade).toBeNull();
    expect(metrics.trunk.main_verde_percentual).toBeNull();
    expect(metrics.dora.lead_time.mediana).toBeNull();
    expect(metrics.mudancas[0]?.main_vermelha).toBeNull();
  });

  it("campo novo é ignorado; tipo errado reprova sem copiar o valor", async () => {
    const data = await fixture();
    expect(parseMetrics({ ...data, campo_novo: { x: 1 } }).ok).toBe(true);
    const bad = parseMetrics({ ...data, trunk: { ...(data.trunk as object), prs: "segredo" } });
    expect(bad).toMatchObject({ ok: false, reason: expect.stringMatching(/trunk\.prs/) });
    expect(JSON.stringify(bad)).not.toContain("segredo");
    expect(parseMetrics("lixo")).toMatchObject({ ok: false });
    expect(parseMetrics({ ...data, mudancas: undefined })).toMatchObject({
      reason: expect.stringMatching(/mudancas: esperado lista/),
    });
  });

  it("versão nova do contrato pede atualizar o portal", async () => {
    expect(parseMetrics({ ...(await fixture()), versao: 2 })).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/versão 2.*atualize o portal/),
    });
  });

  it("zip: acha o JSON em qualquer pasta e respeita os limites", async () => {
    const text = JSON.stringify(await fixture());
    const zip = zipSync({ "pasta/hermes-metricas.json": strToU8(text) });
    const read = readZipJson(zip, "hermes-metricas.json", 1024 * 1024);
    expect(read.ok && parseMetrics(read.data).ok).toBe(true);
    expect(readZipJson(zip, "hermes-metricas.json", 10)).toMatchObject({ ok: false });
    expect(readZipJson(strToU8("lixo"), "x.json", 10)).toEqual({
      ok: false,
      reason: "zip ilegível",
    });
  });
});

describe("artefato hermes-metricas no GitHub", () => {
  const artifact = (id: number, branch: string, expired = false) => ({
    id,
    expired,
    workflow_run: { id: id * 10, head_branch: branch },
  });

  it("o mais novo do branch padrão, não expirado", () => {
    const list = [artifact(5, "main"), artifact(9, "feat/x"), artifact(7, "main", true)];
    expect(latestMetricsArtifact(list, "main")?.id).toBe(5);
    expect(latestMetricsArtifact([artifact(1, "dev")], "main")).toBeNull();
  });

  it("sem artefato (engine anterior à v0.41.0) = missing; zip ok vira métricas", async () => {
    const zip = zipSync({ "hermes-metricas.json": strToU8(JSON.stringify(await fixture())) });
    let downloads = 0;
    const octokit = (artifacts: unknown[]) =>
      ({
        rest: {
          actions: {
            listArtifactsForRepo: async () => ({ data: { artifacts } }),
            downloadArtifact: async () => {
              downloads += 1;
              return { data: zip.buffer };
            },
          },
        },
      }) as never;
    const repo = { owner: "acme", repo: "loja-web" };
    expect(await new MetricsReader(octokit([])).read(repo, "main")).toEqual({ kind: "missing" });
    const reader = new MetricsReader(octokit([artifact(3, "main")]));
    const state = await reader.read(repo, "main");
    expect(state).toMatchObject({
      kind: "ok",
      runUrl: "https://github.com/acme/loja-web/actions/runs/30",
    });
    await reader.read(repo, "main");
    expect(downloads).toBe(1); // artefato é imutável: baixa uma vez
  });
});

describe("fonte de exemplos", () => {
  it("métricas, ausência e caminho escondido", async () => {
    expect((await source.getMetrics("loja-web")).kind).toBe("ok");
    expect(await source.getMetrics("estoque")).toEqual({ kind: "missing" });
    expect(await source.getMetrics("../loja-web")).toEqual({ kind: "missing" });
  });
});

describe("números legíveis", () => {
  it("duração, percentual e '—' para o que não se sabe", () => {
    expect(duration(0.3)).toBe("18 min");
    expect(duration(5)).toBe("5 h");
    expect(duration(71.8)).toBe("3 dias");
    expect(duration(null)).toBe("—");
    expect(percent(12.5)).toBe("12,5%");
    expect(percent(0)).toBe("0%");
    expect(percent(null)).toBe("—");
    expect(perWeek(1.9)).toBe("1,9 por semana");
    const dist = { mediana: 2, p90: 14, amostras: 136, unidade: "linhas" };
    expect(median(dist)).toBe("2 linhas");
    expect(p90(dist)).toBe("14 linhas");
    expect(median({ ...dist, unidade: "dias", mediana: 1 })).toBe("1 dia");
    expect(median(null)).toBe("—");
  });

  it("teriam sido bloqueados", async () => {
    const { trunk } = ok(await fixture());
    expect(wouldBlockLine(trunk)).toBe("TBD001 1 · TBD002 1 · TBD003 1 (de 5 PRs)");
    expect(wouldBlockTotal(trunk)).toBe(3);
    const unknown = { ...trunk, teriam_bloqueado: { ...trunk.teriam_bloqueado, TBD003: null } };
    expect(wouldBlockLine(unknown)).toContain("TBD003 —");
    expect(wouldBlockTotal(unknown)).toBeNull();
  });
});
