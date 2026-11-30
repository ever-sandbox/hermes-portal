import type { CandidateAcceptance, CandidateManifest, OverlayOrigin } from "./releases";

/**
 * Entrega por GitOps: o que o `hermes.yml` declara, o digest de cada overlay e os PRs de
 * promoção e rollback que o Hermes abre. Tudo somente leitura.
 */

/** Níveis de segurança do engine, do mais leve ao mais rígido. */
export const SECURITY_LEVELS = ["wood", "bronze", "silver", "gold"] as const;
export type SecurityLevel = (typeof SECURITY_LEVELS)[number];

/** Um ambiente da cadeia (`ciclo.ambientes` do `hermes.yml`). */
export interface EnvironmentConfig {
  name: string;
  promotesFrom: string | null;
  /** Promove sem aprovação humana (auto-merge do PR de promoção). */
  automatic: boolean;
  /** Exige aprovação de outra pessoa (ou etiqueta no modo dev). */
  production: boolean;
  /** Roda smoke depois de cada promoção para este ambiente. */
  smoke: boolean;
  /** Vazio herda os aprovadores padrão da org. */
  approvers: string[];
  /** Quem aceita a candidata (UAT) deste ambiente; vazio usa `approvers`. */
  acceptors: string[];
  /** Listado em `ciclo.entrega.pausar`: o Hermes não abre promoção para ele. */
  frozen: boolean;
}

/** O que o portal usa do `hermes.yml` da raiz do monorepo. */
export interface RepoConfig {
  product: string | null;
  environments: EnvironmentConfig[];
  securityLevel: SecurityLevel | null;
  /** `observe`, `warn` ou `block`. */
  securityMode: string | null;
  /** Targets com smoke configurado em `alvos.smoke`. */
  smokeTargets: string[];
  engineRef: string | null;
  /** Bloco `modo_dev` do `hermes.yml` (ADR 0022 do engine); só vale se a org permitir. */
  devMode: DevMode | null;
}

/** Último commit que mexeu no overlay e o PR de onde ele veio. */
export interface OverlayChange {
  sha: string;
  message: string;
  committedAt: string | null;
  prNumber: number | null;
}

/** `infra/kubernetes/kustomize/<target>/overlays/<ambiente>/kustomization.yaml`. */
export interface Overlay {
  target: string;
  environment: string;
  path: string;
  image: string | null;
  digest: string | null;
  change: OverlayChange | null;
  /** `hermes-origem.yaml` ao lado do kustomization (engine v0.12+); `null` em overlays antigos. */
  origin: OverlayOrigin | null;
}

export type PromotionKind = "promotion" | "rollback" | "candidate";
export type PullRequestState = "open" | "merged" | "closed";
/** Estado do check `Hermes CI` no último commit do PR. */
export type CheckState = "success" | "failure" | "pending" | "missing";
/** Resumo do `mergeable_state` do GitHub. */
export type MergeState = "clean" | "conflict" | "behind" | "blocked" | "unknown";

export interface Approval {
  user: string;
  /** Revisão APPROVED ou etiqueta `hermes:aprovado` (só vale no modo dev). */
  via: "review" | "label";
  at: string | null;
}

/** PR aberto pelo Hermes (`hermes: promover <env> (<sha7>)` ou `hermes: rollback …`). */
export interface PromotionPullRequest {
  number: number;
  title: string;
  url: string;
  kind: PromotionKind;
  environment: string | null;
  /** Commit da main citado no título. */
  sha7: string | null;
  /** Número da candidata (`hermes: candidata N para …` ou `hermes: promover <env> com a candidata N …`). */
  candidate: number | null;
  state: PullRequestState;
  draft: boolean;
  author: string | null;
  createdAt: string;
  mergedAt: string | null;
  mergedBy: string | null;
  labels: string[];
  /** Só preenchido para PRs abertos e para os que explicam um overlay atual. */
  approvals: Approval[];
  hermesCi: CheckState;
  mergeState: MergeState;
  autoMerge: boolean;
  /** Targets cujos overlays o PR altera (só para PRs abertos). */
  targets: string[];
}

export interface DeliveryData {
  /** `null` quando o `hermes.yml` não existe ou não pôde ser lido. */
  config: RepoConfig | null;
  /** Por que a configuração não está disponível (mostrado na interface). */
  configError: string | null;
  overlays: Overlay[];
  /** PRs do Hermes, do mais recente para o mais antigo. */
  promotions: PromotionPullRequest[];
  /** Manifestos de candidata (no branch padrão e nos PRs de candidata abertos). */
  candidates: CandidateManifest[];
  acceptances: CandidateAcceptance[];
}

/** `modo_dev` declarado na org (`governanca.modo_dev`) ou no repo (`hermes.yml`). */
export interface DevMode {
  expires: string;
  reason: string | null;
  selfApproval: boolean;
}

/** Entrada de `administradores` do `hermes-org.yml`: um usuário ou um time (`org*time`). */
export type AdminEntry =
  { kind: "user"; login: string } | { kind: "team"; org: string; team: string };

export interface Governance {
  devMode: DevMode | null;
  /** `governanca.modo_dev_no_repo`: repos podem ligar o próprio modo desenvolvimento. */
  repoDevModeAllowed: boolean;
  /** `administradores` (raiz do `hermes-org.yml`): quem vê a área de políticas. */
  admins: AdminEntry[];
  /** De onde veio (`<owner>/.github/hermes-org.yml`), para a interface citar. */
  source: string | null;
  error: string | null;
}

export const EMPTY_DELIVERY: DeliveryData = {
  config: null,
  configError: null,
  overlays: [],
  promotions: [],
  candidates: [],
  acceptances: [],
};
