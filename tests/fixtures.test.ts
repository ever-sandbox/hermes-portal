import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { validateReport } from "@/lib/contracts/validate";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const ROOT = "fixtures";
const source = new FixtureSource(ROOT);

async function reportFiles(): Promise<string[]> {
  // `politicas/` guarda o catálogo e o relatório de exemplo, não um monorepo.
  const monorepos = (await readdir(ROOT, { withFileTypes: true })).filter(
    (d) => d.isDirectory() && d.name !== "politicas",
  );
  const nested = await Promise.all(
    monorepos.map(async (p) => {
      const dir = join(ROOT, p.name, "runs");
      return (await readdir(dir)).map((file) => join(dir, file));
    }),
  );
  return nested.flat();
}

describe("fixtures", () => {
  it("todo relatório de exemplo valida contra o schema", async () => {
    const files = await reportFiles();
    expect(files.length).toBeGreaterThanOrEqual(3);
    for (const file of files) {
      const result = validateReport(JSON.parse(await readFile(file, "utf-8")));
      expect(result.ok ? [] : result.errors, file).toEqual([]);
    }
  });

  it("lista execuções da mais recente para a mais antiga", async () => {
    const runs = await source.listRuns("loja-web");
    expect(runs.map((r) => r.id)).toEqual(["9004", "9003", "9002", "9001", "8990"]);
  });

  it("monorepo desconhecido ou caminho estranho não lê o disco", async () => {
    expect(await source.listRuns("../loja-web")).toEqual([]);
    expect(await source.listReleases("nao-existe")).toEqual([]);
    expect(await source.getRun("loja-web", "1")).toBeNull();
  });

  it("monorepo sem execuções devolve listas vazias", async () => {
    expect(await source.listRuns("relatorios")).toEqual([]);
    expect((await source.getDelivery("relatorios")).overlays).toEqual([]);
  });
});
