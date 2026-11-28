import type { HermesReport } from "@/lib/contracts";
import type { DeliveryData, Governance } from "./delivery";

export type * from "./delivery";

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

/** Uma execução do Hermes: o relatório e o contexto que vem do GitHub. */
export interface RunRecord {
  /** ID da execução do workflow no GitHub. */
  id: string;
  monorepo: string;
  prNumber: number | null;
  branch: string | null;
  report: HermesReport;
}

export interface Release {
  tag: string;
  name: string;
  publishedAt: string | null;
  prerelease: boolean;
  url: string | null;
  body: string;
}

export type DeploymentState =
  "success" | "failure" | "error" | "in_progress" | "queued" | "pending" | "inactive" | "unknown";

export interface Deployment {
  id: string;
  environment: string;
  sha: string;
  ref: string;
  createdAt: string;
  state: DeploymentState;
  url: string | null;
}

/** Fonte de dados do portal. Somente leitura, sempre. */
export interface ReportSource {
  readonly kind: "fixtures" | "github";
  listMonorepos(): Promise<Monorepo[]>;
  /** Times e seus monorepos; monorepo sem time aparece como "sem time". */
  listTeams(): Promise<Team[]>;
  /** Execuções do monorepo, da mais recente para a mais antiga. */
  listRuns(monorepo: string): Promise<RunRecord[]>;
  getRun(monorepo: string, id: string): Promise<RunRecord | null>;
  listReleases(monorepo: string): Promise<Release[]>;
  /** Implantações do monorepo, da mais recente para a mais antiga. */
  listDeployments(monorepo: string): Promise<Deployment[]>;
  /** `hermes.yml`, digest de cada overlay GitOps e PRs de promoção/rollback do Hermes. */
  getDelivery(monorepo: string): Promise<DeliveryData>;
  /** Governança da org (`hermes-org.yml`): hoje, o modo desenvolvimento. */
  getGovernance(): Promise<Governance>;
}
