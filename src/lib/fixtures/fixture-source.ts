import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseReport } from "@/lib/contracts/validate";
import { sortDeployments, sortRuns } from "@/lib/data/sort";
import type { Deployment, Product, Release, ReportSource, RunRecord } from "@/lib/data/types";

/** Entrada de `fixtures/<produto>/runs.json`: contexto do GitHub + caminho do relatório. */
interface RunIndexEntry {
  id: string;
  prNumber: number | null;
  branch: string | null;
  report: string;
}

async function readJson<T>(path: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path, "utf-8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw error;
  }
}

/**
 * Lê relatórios de exemplo de `fixtures/`. Todo relatório é validado contra o schema; um
 * relatório inválido é erro (os exemplos precisam ser sempre fiéis ao contrato).
 */
export class FixtureSource implements ReportSource {
  readonly kind = "fixtures" as const;

  constructor(private readonly root: string) {}

  async listProducts(): Promise<Product[]> {
    return readJson<Product[]>(join(this.root, "products.json"), []);
  }

  async listRuns(product: string): Promise<RunRecord[]> {
    const dir = await this.productDir(product);
    if (!dir) return [];
    const index = await readJson<RunIndexEntry[]>(join(dir, "runs.json"), []);
    const runs = await Promise.all(
      index.map(async (entry): Promise<RunRecord> => {
        const file = join(dir, entry.report);
        const report = parseReport(await readFile(file, "utf-8"), file);
        return { id: entry.id, product, prNumber: entry.prNumber, branch: entry.branch, report };
      }),
    );
    return sortRuns(runs);
  }

  async getRun(product: string, id: string): Promise<RunRecord | null> {
    const runs = await this.listRuns(product);
    return runs.find((run) => run.id === id) ?? null;
  }

  async listReleases(product: string): Promise<Release[]> {
    const dir = await this.productDir(product);
    return dir ? readJson<Release[]>(join(dir, "releases.json"), []) : [];
  }

  async listDeployments(product: string): Promise<Deployment[]> {
    const dir = await this.productDir(product);
    if (!dir) return [];
    return sortDeployments(await readJson<Deployment[]>(join(dir, "deployments.json"), []));
  }

  /** Só produtos listados viram caminho no disco (o nome vem da URL). */
  private async productDir(product: string): Promise<string | null> {
    const products = await this.listProducts();
    return products.some((p) => p.name === product) ? join(this.root, product) : null;
  }
}
