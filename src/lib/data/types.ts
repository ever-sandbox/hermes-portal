import type { HermesReport } from "@/lib/contracts";
import type { DeliveryData, Governance } from "./delivery";
import type { MainHealth } from "./main-state";
import type { MetricsState } from "./metrics";
import type { PoliciesData } from "./policies";
import type { WorkflowState } from "./promotion";
import type { RepoRequestDetail, RepoRequests } from "./repo-requests";
import type { Trail } from "./trail";

export type * from "./delivery";
export type * from "./policies";

/** Um monorepo é um repositório que publica relatórios do Hermes. */
export interface Monorepo {
  /** Nome curto usado na URL (nome do repositório). */
  name: string;
  /** `<owner>/<nome>`. */
  repo: string;
  description: string | null;
}

/**
 * Time dono de um ou mais monorepos (hierarquia: Time → Monorepos → Targets). Um time quase
 * sempre tem mais de um monorepo.
 */
export interface Team {
  /** Identificador curto, usado na URL (`?time=`). */
  slug: string;
  name: string;
  /** Monorepos do time, como `<owner>/<nome>`. */
  monorepos: string[];
}

/** Times e de onde vieram; `notice` explica uma degradação (mostrado na interface). */
export interface TeamDirectory {
  teams: Team[];
  /** `github` (times da org), `file` (teams.json) ou `none`. */
  origin: "github" | "file" | "none";
  notice: string | null;
}

/** Uma execução do Hermes: o relatório e o contexto que vem do GitHub. */
export interface RunRecord {
  /** ID da execução do workflow no GitHub. */
  id: string;
  monorepo: string;
  prNumber: number | null;
  branch: string | null;
  /** Título do PR (`display_title` da execução de pull request); ausente se não se sabe. */
  title?: string | null;
  report: HermesReport;
  /** Link do artefato `hermes-sbom` (CycloneDX) desta execução, se publicado e não expirado. */
  sbomUrl: string | null;
}

export interface Release {
  tag: string;
  name: string;
  publishedAt: string | null;
  prerelease: boolean;
  url: string | null;
  body: string;
}

/** Fonte de dados do portal. Somente leitura, sempre (os disparos ficam fora daqui). */
export interface ReportSource {
  readonly kind: "fixtures" | "github";
  /** `<owner>/<nome>` do `hermes-org.yml`; `null` = público (exemplos). */
  readonly governanceRepo: string | null;
  listMonorepos(): Promise<Monorepo[]>;
  /** Times e seus monorepos; monorepo sem time aparece como "sem time". */
  listTeams(): Promise<TeamDirectory>;
  /** Execuções do monorepo, da mais recente para a mais antiga. */
  listRuns(monorepo: string): Promise<RunRecord[]>;
  getRun(monorepo: string, id: string): Promise<RunRecord | null>;
  listReleases(monorepo: string): Promise<Release[]>;
  /** `hermes.yml`, digest de cada overlay GitOps e PRs de promoção/rollback do Hermes. */
  getDelivery(monorepo: string): Promise<DeliveryData>;
  /** Governança da org (`hermes-org.yml`): hoje, o modo desenvolvimento. */
  getGovernance(): Promise<Governance>;
  /** O workflow `hermes-promover.yml` existe no repositório? (leitura) */
  getPromoteWorkflow(monorepo: string): Promise<WorkflowState>;
  /** `login` é membro ativo do time `org/time`? (decide quem é admin; pode lançar) */
  isTeamMember(org: string, team: string, login: string): Promise<boolean>;
  /** Métricas DORA e trunk do último push no branch padrão (artefato `hermes-metricas`). */
  getMetrics(monorepo: string): Promise<MetricsState>;
  /** A main está vermelha? `null` = não se sabe. */
  getMainHealth(monorepo: string): Promise<MainHealth | null>;
  /** Caminho até produção do PR de código (comentário do Hermes), se houver. */
  getTrail(monorepo: string, pr: number): Promise<Trail | null>;
  /** Políticas por organização: catálogo padrão e, por org, catálogo efetivo e auditoria (pasta local). */
  getPolicies(): Promise<PoliciesData>;
  /** Pedidos de repositório novo (issues `hermes-novo-repo` do repositório da org). */
  listRepoRequests(): Promise<RepoRequests>;
  /** Um pedido com a história; `null` se não existe ou não é pedido. */
  getRepoRequest(number: number): Promise<RepoRequestDetail | null>;
}
