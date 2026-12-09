import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseReport } from "@/lib/contracts/validate";
import { sortRuns } from "@/lib/data/sort";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import type { MainHealth } from "@/lib/data/main-state";
import { parseMetrics, type MetricsState } from "@/lib/data/metrics";
import { parseTrail, type Trail } from "@/lib/data/trail";
import {
  overlayFile,
  parseAdmins,
  parseDevMode,
  parseRepoDevModeAllowed,
  parseRepoConfig,
} from "@/lib/data/parse-delivery";
import { readPoliciesDir } from "@/lib/data/policies-dir";
import { PROMOTE_WORKFLOW, type WorkflowState } from "@/lib/data/promotion";
import type { RepoRequestDetail, RepoRequests } from "@/lib/data/repo-requests";
import { fixtureRequest, fixtureRequests } from "./requests";
import type {
  DeliveryData,
  Governance,
  Monorepo,
  PoliciesData,
  Overlay,
  PromotionPullRequest,
  Team,
  TeamDirectory,
  Release,
  ReportSource,
  RunRecord,
} from "@/lib/data/types";

/** Entrada de `fixtures/<monorepo>/runs.json`: contexto do GitHub + caminho do relatório. */
interface RunIndexEntry {
  id: string;
  prNumber: number | null;
  branch: string | null;
  /** Título do PR, como o GitHub mostra na execução. */
  title?: string | null;
  report: string;
  sbomUrl?: string | null;
}

type FixtureOverlay = Omit<Overlay, "path" | "origin"> & Partial<Pick<Overlay, "origin">>;
type FixturePromotion = Omit<PromotionPullRequest, "candidate"> &
  Partial<Pick<PromotionPullRequest, "candidate">>;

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
  readonly governanceRepo = null;

  /** `policiesDir` (HERMES_PORTAL_POLICIES_DIR) troca os exemplos de `politicas/` por dados locais. */
  constructor(
    private readonly root: string,
    private readonly policiesDir: string | null = null,
  ) {}

  async listMonorepos(): Promise<Monorepo[]> {
    return readJson<Monorepo[]>(join(this.root, "monorepos.json"), []);
  }

  async listTeams(): Promise<TeamDirectory> {
    const teams = await readJson<Team[]>(join(this.root, "teams.json"), []);
    return teams.length > 0
      ? { teams, origin: "file", notice: null }
      : { teams, origin: "none", notice: "teams.json não encontrado ou vazio." };
  }

  async listRuns(monorepo: string): Promise<RunRecord[]> {
    const dir = await this.monorepoDir(monorepo);
    if (!dir) return [];
    const index = await readJson<RunIndexEntry[]>(join(dir, "runs.json"), []);
    const runs = await Promise.all(
      index.map(async (entry): Promise<RunRecord> => {
        const file = join(dir, entry.report);
        const report = parseReport(await readFile(file, "utf-8"), file);
        const { id, prNumber, branch, title = null } = entry;
        return { id, monorepo, prNumber, branch, title, report, sbomUrl: entry.sbomUrl ?? null };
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

  /**
   * `hermes.yml`, `overlays.json` (sem `path`), `promotions.json` e `candidates.json`
   * (`{ candidates, acceptances }`) do monorepo. Campos novos ausentes valem `null`.
   */
  async getDelivery(monorepo: string): Promise<DeliveryData> {
    const dir = await this.monorepoDir(monorepo);
    if (!dir) return EMPTY_DELIVERY;
    const [config, overlays, promotions, releases] = await Promise.all([
      readText(join(dir, "hermes.yml")),
      readJson<FixtureOverlay[]>(join(dir, "overlays.json"), []),
      readJson<FixturePromotion[]>(join(dir, "promotions.json"), []),
      readJson<Partial<Pick<DeliveryData, "candidates" | "acceptances">>>(
        join(dir, "candidates.json"),
        {},
      ),
    ]);
    return {
      config: config === null ? null : parseRepoConfig(config),
      configError: config === null ? "hermes.yml não encontrado." : null,
      overlays: overlays.map((o) => ({
        ...o,
        path: overlayFile(o.target, o.environment),
        origin: o.origin ?? null,
      })),
      promotions: promotions.map((p) => ({ ...p, candidate: p.candidate ?? null })),
      candidates: releases.candidates ?? [],
      acceptances: releases.acceptances ?? [],
    };
  }

  async getGovernance(): Promise<Governance> {
    const source = "fixtures/hermes-org.yml";
    const text = await readText(join(this.root, "hermes-org.yml"));
    if (text === null)
      return {
        devMode: null,
        repoDevModeAllowed: false,
        admins: [],
        source,
        error: "hermes-org.yml não encontrado.",
      };
    return {
      devMode: parseDevMode(text),
      repoDevModeAllowed: parseRepoDevModeAllowed(text),
      admins: parseAdmins(text),
      source,
      error: null,
    };
  }

  /** `workflows.json` do monorepo: nomes dos arquivos em `.github/workflows/`. */
  async getPromoteWorkflow(monorepo: string): Promise<WorkflowState> {
    const dir = await this.monorepoDir(monorepo);
    if (!dir) return "unknown";
    const workflows = await readJson<string[]>(join(dir, "workflows.json"), []);
    return workflows.includes(PROMOTE_WORKFLOW) ? "present" : "missing";
  }

  /** `membros-times.json`: `{ "org*time": ["login", …] }` (logins sem diferenciar caixa). */
  async isTeamMember(org: string, team: string, login: string): Promise<boolean> {
    const members = await readJson<Record<string, string[]>>(
      join(this.root, "membros-times.json"),
      {},
    );
    const key = `${org}*${team}`.toLowerCase();
    const entry = Object.entries(members).find(([name]) => name.toLowerCase() === key)?.[1];
    return (entry ?? []).some((member) => member.toLowerCase() === login.toLowerCase());
  }

  /** `metricas.json` do monorepo (o mesmo `hermes-metricas.json` do artefato). */
  async getMetrics(monorepo: string): Promise<MetricsState> {
    const dir = await this.monorepoDir(monorepo);
    const data = dir ? await readJson<unknown>(join(dir, "metricas.json"), null) : null;
    if (data === null) return { kind: "missing" };
    const parsed = parseMetrics(data);
    return parsed.ok
      ? { kind: "ok", metrics: parsed.metrics, runUrl: null }
      : { kind: "invalid", reason: parsed.reason };
  }

  /** `main.json`: o estado da main já decidido (`{ "red": false }` ou o culpado). */
  async getMainHealth(monorepo: string): Promise<MainHealth | null> {
    const dir = await this.monorepoDir(monorepo);
    return dir ? readJson<MainHealth | null>(join(dir, "main.json"), null) : null;
  }

  /** `caminhos.json`: `{ "<pr>": "<corpo do comentário do Hermes>" }`. */
  async getTrail(monorepo: string, pr: number): Promise<Trail | null> {
    const dir = await this.monorepoDir(monorepo);
    if (!dir) return null;
    const bodies = await readJson<Record<string, string>>(join(dir, "caminhos.json"), {});
    const parsed = parseTrail(bodies[String(pr)] ?? "");
    return parsed && { ...parsed, updatedAt: null, url: null };
  }

  async getPolicies(): Promise<PoliciesData> {
    if (this.policiesDir) return readPoliciesDir(this.policiesDir);
    return readPoliciesDir(join(this.root, "politicas"), "fixtures/politicas");
  }

  listRepoRequests(): Promise<RepoRequests> {
    return fixtureRequests(this.root);
  }

  getRepoRequest(number: number): Promise<RepoRequestDetail | null> {
    return fixtureRequest(this.root, number);
  }

  /** Só monorepos listados viram caminho no disco (o nome vem da URL). */
  private async monorepoDir(monorepo: string): Promise<string | null> {
    const monorepos = await this.listMonorepos();
    return monorepos.some((p) => p.name === monorepo) ? join(this.root, monorepo) : null;
  }
}
