/* eslint-disable */
/**
 * GERADO por `npm run contracts:generate` a partir de contracts/hermes-report.schema.json.
 * Não edite à mão: altere o schema (vindo do hermes-engine) e gere de novo.
 */

export type ContentHash = string | null;
export type Digest = string;
export type Image = string;
/**
 * Papel da imagem publicada: a aplicação do target ou as migrações de banco (ADR 0037).
 */
export type ImageKind = "app" | "migration";
export type Signed = boolean;
export type Tags = string[];
export type Target = string;
export type Version = string | null;
export type Artifacts = Artifact[];
export type Delivery = string[];
export type Ref = string;
export type Version1 = string;
/**
 * Códigos de saída documentados, iguais em todo comando do Hermes.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "ExitCode".
 */
export type ExitCode = 0 | 1 | 2 | 3 | 4;
/**
 * Natureza do achado; define qual código de saída ele produz quando bloqueia.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "FindingClass".
 */
export type FindingClass = "validation" | "config" | "policy" | "infrastructure";
export type Fix = string;
export type Location = string | null;
export type Message = string;
export type RuleId = string;
/**
 * Peso do achado. Só ``block`` altera o código de saída.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "Severity".
 */
export type Severity = "info" | "warn" | "block";
export type Waivable = boolean;
export type Findings = FindingModel[];
/**
 * O que o nível faz com um gate: não roda, roda só para informar, ou bloqueia o merge.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "Enforcement".
 */
export type Enforcement = "off" | "observe" | "warn" | "block";
export type Findings1 = FindingModel[];
/**
 * Gates com nome agnóstico de ferramenta: o check é o contrato, a ferramenta é detalhe.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "Gate".
 */
export type Gate =
  | "compliance"
  | "secrets"
  | "sast"
  | "test"
  | "build"
  | "vulnerability"
  | "signature"
  | "sca"
  | "sbom"
  | "dast";
export type Seconds = number | null;
/**
 * Resultado de um check. Ausente, pulado sem motivo ou com zero testes nunca é sucesso.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "CheckStatus".
 */
export type CheckStatus =
  | "passed"
  | "failed"
  | "error"
  | "skipped:not-applicable"
  | "skipped:not-selected"
  | "skipped:inert"
  | "blocked"
  | "waived";
export type Target1 = string | null;
export type Gates = GateResult[];
export type Hash = string;
/**
 * Se o resultado veio de cache ou foi executado agora; independente de ``CheckStatus``.
 */
export type CacheStatus = "reused" | "executed" | "unknown";
export type ContentHash1 = string | null;
export type Id = string;
/**
 * Diretório do target; '.' quando o target é a raiz do repositório.
 */
export type Path = string;
/**
 * Explicação legível de --why.
 */
export type Reasons = string[];
/**
 * Não mudou neste commit: entrou porque ainda não chegou ao 1º ambiente.
 */
export type Resumed = boolean;
export type Selected = boolean;
export type Stack = string;
export type Targets = TargetPlan[];
export type Waves = string[][];
export type BaseSha = string | null;
/**
 * Evento que originou a execução (vem do CI, nunca de flag ou config).
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "Event".
 */
export type Event = "pull_request" | "merge_group" | "push" | "schedule" | "dispatch" | "local";
export type FinishedAt = string;
/**
 * Repositório no formato <owner>/<nome>.
 */
export type Repo = string;
export type Sha = string;
export type StartedAt = string;
export type Url = string | null;
export type Artifact1 = string;
export type Path1 = string;
export type Schema = "hermes-report/v1";
/**
 * Nível de exigência de segurança de um repositório, do mais leve ao mais rígido.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "SecurityLevel".
 */
export type SecurityLevel = "wood" | "bronze" | "silver" | "gold";
/**
 * Como um gate bloqueante se comporta durante a adoção: observa, avisa ou bloqueia.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "GateMode".
 */
export type GateMode = "observe" | "warn" | "block";
export type Detail = string;
export type Environment = string;
export type Ok = boolean;
export type Target2 = string;
export type Smoke = SmokeEntry[];
export type Level = "" | "patch" | "minor" | "major";
export type Previous = string | null;
export type Target3 = string;
export type Version2 = string;
export type Versions = VersionInfo[];
/**
 * Se o resultado veio de cache ou foi executado agora; independente de ``CheckStatus``.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "CacheStatus".
 */
export type CacheStatus1 = "reused" | "executed" | "unknown";
/**
 * Papel da imagem publicada: a aplicação do target ou as migrações de banco (ADR 0037).
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "ImageKind".
 */
export type ImageKind1 = "app" | "migration";

/**
 * Raiz do ``hermes-report.json``.
 */
export interface HermesReportV1 {
  artifacts?: Artifacts;
  delivery?: Delivery;
  engine: EngineInfo;
  exit_code: ExitCode;
  findings?: Findings;
  gates: Gates;
  plan: Plan;
  run: RunInfo;
  sbom?: SbomInfo | null;
  schema: Schema;
  security?: SecurityInfo | null;
  smoke?: Smoke;
  verdict: CheckStatus;
  versions?: Versions;
}
/**
 * Imagem publicada; referenciada sempre por digest.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "Artifact".
 */
export interface Artifact {
  content_hash?: ContentHash;
  digest: Digest;
  image: Image;
  kind?: ImageKind;
  signed?: Signed;
  tags?: Tags;
  target: Target;
  version?: Version;
}
/**
 * Versão do engine que produziu o relatório.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "EngineInfo".
 */
export interface EngineInfo {
  ref: Ref;
  version: Version1;
}
/**
 * Achado serializado.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "FindingModel".
 */
export interface FindingModel {
  finding_class: FindingClass;
  fix: Fix;
  location?: Location;
  message: Message;
  rule_id: RuleId;
  severity: Severity;
  waivable?: Waivable;
}
/**
 * Resultado de um gate, opcionalmente por alvo.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "GateResult".
 */
export interface GateResult {
  enforcement: Enforcement;
  findings?: Findings1;
  gate: Gate;
  seconds?: Seconds;
  status: CheckStatus;
  target?: Target1;
}
/**
 * Plano determinístico: alvos e ondas (waves) em ordem de dependência.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "Plan".
 */
export interface Plan {
  hash: Hash;
  targets: Targets;
  waves: Waves;
}
/**
 * Um alvo do plano e o motivo de ter entrado (ou não).
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "TargetPlan".
 */
export interface TargetPlan {
  cache?: CacheStatus;
  content_hash?: ContentHash1;
  id: Id;
  path: Path;
  reasons: Reasons;
  resumed?: Resumed;
  selected: Selected;
  stack: Stack;
}
/**
 * Contexto da execução.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "RunInfo".
 */
export interface RunInfo {
  base_sha?: BaseSha;
  event: Event;
  finished_at: FinishedAt;
  repo: Repo;
  sha: Sha;
  started_at: StartedAt;
  url?: Url;
}
/**
 * Onde o SBOM desta execução foi publicado (artefato do Actions).
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "SbomInfo".
 */
export interface SbomInfo {
  artifact: Artifact1;
  path: Path1;
}
/**
 * Nível e modo efetivos aplicados nesta execução (depois do piso da org).
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "SecurityInfo".
 */
export interface SecurityInfo {
  level: SecurityLevel;
  mode: GateMode;
}
/**
 * Smoke de um target num ambiente, rodado depois de a promoção entrar.
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "SmokeEntry".
 */
export interface SmokeEntry {
  detail: Detail;
  environment: Environment;
  ok: Ok;
  target: Target2;
}
/**
 * Versão SemVer calculada para um target do plano (no PR, é a versão prevista).
 *
 * This interface was referenced by `HermesReportV1`'s JSON-Schema
 * via the `definition` "VersionInfo".
 */
export interface VersionInfo {
  level?: Level;
  previous?: Previous;
  target: Target3;
  version: Version2;
}
