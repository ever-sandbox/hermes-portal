import type { HermesReport } from "@/lib/contracts";

/** Um produto é um repositório que publica relatórios do Hermes. */
export interface Product {
  /** Nome curto usado na URL (nome do repositório). */
  name: string;
  /** `<owner>/<nome>`. */
  repo: string;
  description: string | null;
}

/** Uma execução do Hermes: o relatório e o contexto que vem do GitHub. */
export interface RunRecord {
  /** ID da execução do workflow no GitHub. */
  id: string;
  product: string;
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
  listProducts(): Promise<Product[]>;
  /** Execuções do produto, da mais recente para a mais antiga. */
  listRuns(product: string): Promise<RunRecord[]>;
  getRun(product: string, id: string): Promise<RunRecord | null>;
  listReleases(product: string): Promise<Release[]>;
  /** Implantações do produto, da mais recente para a mais antiga. */
  listDeployments(product: string): Promise<Deployment[]>;
}
