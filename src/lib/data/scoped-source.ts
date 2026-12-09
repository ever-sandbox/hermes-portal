import "server-only";
import { EMPTY_DELIVERY } from "./delivery";
import type { MainHealth } from "./main-state";
import type { MetricsState } from "./metrics";
import type { Trail } from "./trail";
import type { WorkflowState } from "./promotion";
import type { RepoRequestDetail, RepoRequests } from "./repo-requests";
import type {
  DeliveryData,
  Governance,
  Monorepo,
  PoliciesData,
  Release,
  ReportSource,
  RunRecord,
  TeamDirectory,
} from "./types";

/** O que uma pessoa pode ler: todos (exemplos) ou só estes `<owner>/<nome>` (minúsculas). */
export type ReadableRepos = "all" | ReadonlySet<string>;

/**
 * A fonte vista por uma pessoa: cada método confere o repositório antes de tocar na fonte (e nos
 * caches dela, que são do processo). Repositório fora da lista é igual a repositório inexistente.
 */
export class ScopedSource implements ReportSource {
  readonly kind: ReportSource["kind"];
  readonly governanceRepo: string | null;

  constructor(
    private readonly inner: ReportSource,
    private readonly readable: ReadableRepos,
  ) {
    this.kind = inner.kind;
    this.governanceRepo = inner.governanceRepo;
  }

  async listMonorepos(): Promise<Monorepo[]> {
    return (await this.inner.listMonorepos()).filter((m) => this.canRead(m.repo));
  }

  async listTeams(): Promise<TeamDirectory> {
    const directory = await this.inner.listTeams();
    if (this.readable === "all") return directory;
    const teams = directory.teams
      .map((team) => ({ ...team, monorepos: team.monorepos.filter((r) => this.canRead(r)) }))
      .filter((team) => team.monorepos.length > 0);
    const hidden = (await this.inner.listMonorepos()).some((m) => !this.canRead(m.repo));
    // O aviso cita orgs e motivos do servidor: só vai inteiro para quem lê tudo.
    const notice =
      directory.notice && hidden ? "Alguns times não puderam ser lidos." : directory.notice;
    return { ...directory, teams, notice };
  }

  async listRuns(monorepo: string): Promise<RunRecord[]> {
    return (await this.knows(monorepo)) ? this.inner.listRuns(monorepo) : [];
  }

  async getRun(monorepo: string, id: string): Promise<RunRecord | null> {
    return (await this.knows(monorepo)) ? this.inner.getRun(monorepo, id) : null;
  }

  async listReleases(monorepo: string): Promise<Release[]> {
    return (await this.knows(monorepo)) ? this.inner.listReleases(monorepo) : [];
  }

  async getDelivery(monorepo: string): Promise<DeliveryData> {
    return (await this.knows(monorepo)) ? this.inner.getDelivery(monorepo) : EMPTY_DELIVERY;
  }

  async getPromoteWorkflow(monorepo: string): Promise<WorkflowState> {
    return (await this.knows(monorepo)) ? this.inner.getPromoteWorkflow(monorepo) : "unknown";
  }

  async getMetrics(monorepo: string): Promise<MetricsState> {
    return (await this.knows(monorepo)) ? this.inner.getMetrics(monorepo) : { kind: "missing" };
  }

  async getMainHealth(monorepo: string): Promise<MainHealth | null> {
    return (await this.knows(monorepo)) ? this.inner.getMainHealth(monorepo) : null;
  }

  async getTrail(monorepo: string, pr: number): Promise<Trail | null> {
    return (await this.knows(monorepo)) ? this.inner.getTrail(monorepo, pr) : null;
  }

  /**
   * A regra da org (datas e permissões) vale para todo repositório e todo membro a vê; o texto
   * livre do motivo e o erro de leitura, só quem lê o repositório da governança.
   */
  async getGovernance(): Promise<Governance> {
    const governance = await this.inner.getGovernance();
    const repo = this.inner.governanceRepo;
    if (repo === null || this.canRead(repo)) return governance;
    const { devMode, error } = governance;
    return {
      ...governance,
      source: "hermes-org.yml",
      devMode: devMode && { ...devMode, reason: null },
      error: error && "não foi possível ler.",
    };
  }

  isTeamMember(org: string, team: string, login: string): Promise<boolean> {
    return this.inner.isTeamMember(org, team, login);
  }

  /** Só admins chegam aqui (`loadPolicies` confere); a auditoria cobre a org inteira. */
  getPolicies(): Promise<PoliciesData> {
    return this.inner.getPolicies();
  }

  /**
   * Pedidos moram no repositório da org: quem não o lê não vê pedido algum (nem o próprio; quem
   * pede precisa de escrita nele, então sempre lê).
   */
  async listRepoRequests(): Promise<RepoRequests> {
    const repo = this.inner.governanceRepo;
    if (repo === null || this.canRead(repo)) return this.inner.listRepoRequests();
    return { owner: null, repo: null, requests: [], error: "sem-leitura" };
  }

  async getRepoRequest(number: number): Promise<RepoRequestDetail | null> {
    const repo = this.inner.governanceRepo;
    return repo === null || this.canRead(repo) ? this.inner.getRepoRequest(number) : null;
  }

  private canRead(repo: string): boolean {
    return this.readable === "all" || this.readable.has(repo.toLowerCase());
  }

  private async knows(monorepo: string): Promise<boolean> {
    return (await this.listMonorepos()).some((m) => m.name === monorepo);
  }
}
