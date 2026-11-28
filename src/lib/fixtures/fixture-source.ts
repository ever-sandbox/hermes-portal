import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseReport } from "@/lib/contracts/validate";
import { sortDeployments, sortRuns } from "@/lib/data/sort";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import { overlayFile, parseDevMode, parseRepoConfig } from "@/lib/data/parse-delivery";
import type {
  DeliveryData,
  Deployment,
  Governance,
  Monorepo,
  Overlay,
  PromotionPullRequest,
  Team,
  Release,
  ReportSource,
  RunRecord,
} from "@/lib/data/types";

/** Entrada de `fixtures/<monorepo>/runs.json`: contexto do GitHub + caminho do relatório. */
interface RunIndexEntry {
  id: string;
  prNumber: number | null;
  branch: string | null;
  report: string;
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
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

  async listMonorepos(): Promise<Monorepo[]> {
    return readJson<Monorepo[]>(join(this.root, "monorepos.json"), []);
  }

  async listTeams(): Promise<Team[]> {
    return readJson<Team[]>(join(this.root, "teams.json"), []);
  }

  async listRuns(monorepo: string): Promise<RunRecord[]> {
    const dir = await this.monorepoDir(monorepo);
    if (!dir) return [];
    const index = await readJson<RunIndexEntry[]>(join(dir, "runs.json"), []);
    const runs = await Promise.all(
      index.map(async (entry): Promise<RunRecord> => {
        const file = join(dir, entry.report);
        const report = parseReport(await readFile(file, "utf-8"), file);
        return { id: entry.id, monorepo, prNumber: entry.prNumber, branch: entry.branch, report };
      }),
    );
    return sortRuns(runs);
  }

  async getRun(monorepo: string, id: string): Promise<RunRecord | null> {
    const runs = await this.listRuns(monorepo);
    return runs.find((run) => run.id === id) ?? null;
  }

  async listReleases(monorepo: string): Promise<Release[]> {
    const dir = await this.monorepoDir(monorepo);
    return dir ? readJson<Release[]>(join(dir, "releases.json"), []) : [];
  }

  async listDeployments(monorepo: string): Promise<Deployment[]> {
    const dir = await this.monorepoDir(monorepo);
    if (!dir) return [];
    return sortDeployments(await readJson<Deployment[]>(join(dir, "deployments.json"), []));
  }

  /** `hermes.yml`, `overlays.json` (sem `path`) e `promotions.json` do monorepo. */
  async getDelivery(monorepo: string): Promise<DeliveryData> {
    const dir = await this.monorepoDir(monorepo);
    if (!dir) return EMPTY_DELIVERY;
    const [config, overlays, promotions] = await Promise.all([
      readText(join(dir, "hermes.yml")),
      readJson<Omit<Overlay, "path">[]>(join(dir, "overlays.json"), []),
      readJson<PromotionPullRequest[]>(join(dir, "promotions.json"), []),
    ]);
    return {
      config: config === null ? null : parseRepoConfig(config),
      configError: config === null ? "hermes.yml não encontrado." : null,
      overlays: overlays.map((o) => ({ ...o, path: overlayFile(o.target, o.environment) })),
      promotions,
    };
  }

  async getGovernance(): Promise<Governance> {
    const source = "fixtures/hermes-org.yml";
    const text = await readText(join(this.root, "hermes-org.yml"));
    if (text === null) return { devMode: null, source, error: "hermes-org.yml não encontrado." };
    return { devMode: parseDevMode(text), source, error: null };
  }

  /** Só monorepos listados viram caminho no disco (o nome vem da URL). */
  private async monorepoDir(monorepo: string): Promise<string | null> {
    const monorepos = await this.listMonorepos();
    return monorepos.some((p) => p.name === monorepo) ? join(this.root, monorepo) : null;
  }
}
