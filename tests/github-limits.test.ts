import { strToU8, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { readReport } from "@/lib/github/artifact";
import { TtlCache } from "@/lib/github/cache";
import { Semaphore } from "@/lib/github/client";
import { artifactRefs } from "@/lib/github/mappers";
import { ReportCache } from "@/lib/github/reports";
import { errorFields, logLine } from "@/lib/log";
import { LruMap } from "@/lib/lru";

const zip = (text: string, name = "hermes-report.json") => zipSync({ [name]: strToU8(text) });

describe("cache com tamanho máximo", () => {
  it("sai o usado há mais tempo", () => {
    const map = new LruMap<number>(2);
    map.set("a", 1);
    map.set("b", 2);
    map.get("a");
    map.set("c", 3);
    expect([map.get("a"), map.get("b"), map.get("c"), map.size]).toEqual([1, undefined, 3, 2]);
  });

  it("TtlCache junta pedidos iguais, vence e não guarda falha", async () => {
    let time = 0;
    const cache = new TtlCache<number>(100, () => time);
    const load = vi.fn(async () => 1);
    await Promise.all([cache.get("k", load), cache.get("k", load)]);
    expect(load).toHaveBeenCalledTimes(1);
    time = 100;
    await cache.get("k", load);
    expect(load).toHaveBeenCalledTimes(2);
    await expect(cache.get("f", () => Promise.reject(new Error("x")))).rejects.toThrow();
    expect(await cache.get("f", async () => 7)).toBe(7);
  });
});

describe("limite de concorrência", () => {
  it("nunca passa do limite, mesmo com erro, e recusa fila grande demais", async () => {
    const gate = new Semaphore(2, 3);
    let active = 0;
    let peak = 0;
    const task = async (fail: boolean) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((done) => setTimeout(done, 5));
      active -= 1;
      if (fail) throw new Error("falhou");
    };
    const results = await Promise.allSettled(
      [true, false, true, false, false, false].map((fail) => gate.run(() => task(fail))),
    );
    expect(peak).toBe(2);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(3);
    await gate.run(() => task(false));
    expect(active).toBe(0);
  });
});

describe("relatório inválido: motivo no log", () => {
  it("diz o que houve, sem o conteúdo", () => {
    expect(readReport(strToU8("lixo"))).toEqual({ ok: false, reason: "zip ilegível" });
    expect(readReport(zip("{}", "outro.json"))).toMatchObject({
      reason: expect.stringMatching(/sem hermes-report.json/),
    });
    expect(readReport(zip("{"))).toEqual({ ok: false, reason: "JSON ilegível" });
    const result = readReport(zip(JSON.stringify({ schema: "hermes-report/v9", segredo: "x1" })));
    expect(result).toMatchObject({ ok: false, reason: expect.stringMatching(/fora do contrato/) });
    expect(JSON.stringify(result)).not.toContain("x1");
  });

  it("registra artefato, execução e motivo", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const octokit = {
      rest: { actions: { downloadArtifact: async () => ({ data: zip("{").buffer }) } },
    } as never;
    const ref = { artifactId: 5, runId: 9, bytes: 10 };
    const repo = { owner: "acme", repo: "a" };
    expect(await new ReportCache(octokit).get("a", repo, ref)).toBeNull();
    expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
      event: "report.invalid",
      monorepo: "a",
      artifact: 5,
      run: 9,
      reason: "JSON ilegível",
    });
    const huge = { ...ref, artifactId: 6, bytes: 1e9 };
    expect(await new ReportCache(octokit).get("a", repo, huge)).toBeNull();
    warn.mockRestore();
  });

  it("um relatório por execução: o mais novo", () => {
    const raw = [3, 8, 5].map((id) => ({ id, expired: false, workflow_run: { id: 1 } }));
    const refs = artifactRefs([...raw, { id: 9, expired: true, workflow_run: { id: 1 } }]);
    expect(refs.map((r) => r.artifactId)).toEqual([8]);
  });
});

describe("log estruturado sem segredos", () => {
  it("tira campos de segredo e cobre tokens dentro de textos", () => {
    const line = logLine("info", "x", {
      login: "ana",
      token: "abc",
      sessionSecret: "def",
      cookie: "ghi",
      error: "falhou com ghu_AbC123 e github_pat_11AA_bb",
    });
    expect(JSON.parse(line)).toMatchObject({ event: "x", login: "ana" });
    expect(line).not.toMatch(/abc|def|ghi|AbC123|11AA/);
  });

  it("quebra de linha não forja outra linha e erro do Octokit não leva cabeçalhos", () => {
    expect(logLine("info", "x", { reason: 'a\n{"event":"falso"}' })).not.toContain("\n");
    const error = Object.assign(new Error("m"), { status: 403, request: { headers: "h" } });
    expect(errorFields(error)).toEqual({ error: "m", status: 403 });
  });
});
