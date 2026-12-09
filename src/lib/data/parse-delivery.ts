import { parse } from "yaml";
import {
  SECURITY_LEVELS,
  type AdminEntry,
  type DevMode,
  type EnvironmentConfig,
  type PromotionKind,
  type RepoConfig,
  type SecurityLevel,
} from "./delivery";

/** Raiz dos overlays GitOps (convenção do engine). */
export const OVERLAY_ROOT = "infra/kubernetes/kustomize";
const OVERLAY_FILE =
  /^infra\/kubernetes\/kustomize\/([^/]+)\/overlays\/([^/]+)\/kustomization\.yaml$/;

const ORIGIN_FILE =
  /^infra\/kubernetes\/kustomize\/([^/]+)\/overlays\/([^/]+)\/hermes-origem\.yaml$/;

/** `hermes-origem.yaml` ao lado do kustomization do overlay (engine v0.12+). */
export function originFile(target: string, environment: string): string {
  return `${OVERLAY_ROOT}/${target}/overlays/${environment}/hermes-origem.yaml`;
}

export function parseOriginFile(path: string): { target: string; environment: string } | null {
  const match = ORIGIN_FILE.exec(path);
  return match?.[1] && match[2] ? { target: match[1], environment: match[2] } : null;
}

export function overlayFile(target: string, environment: string): string {
  return `${OVERLAY_ROOT}/${target}/overlays/${environment}/kustomization.yaml`;
}

/** `(target, ambiente)` de um caminho de overlay, ou `null`. */
export function parseOverlayFile(path: string): { target: string; environment: string } | null {
  const match = OVERLAY_FILE.exec(path);
  return match?.[1] && match[2] ? { target: match[1], environment: match[2] } : null;
}

type Dict = Record<string, unknown>;

function dict(value: unknown): Dict {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Dict) : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** YAML que não é um mapa vira `{}`; YAML inválido lança com a mensagem do parser. */
function parseYamlDict(source: string): Dict {
  return dict(parse(source));
}

/** Imagem e digest do overlay (primeira imagem com `digest`). */
export function parseOverlay(source: string): { image: string | null; digest: string | null } {
  const images = list(parseYamlDict(source).images).map(dict);
  const pinned = images.find((image) => text(image.digest)) ?? images[0];
  return { image: text(pinned?.name), digest: text(pinned?.digest) };
}

function strings(value: unknown): string[] {
  return list(value).filter((a): a is string => typeof a === "string");
}

function securityLevel(value: unknown): SecurityLevel | null {
  return SECURITY_LEVELS.find((level) => level === value) ?? null;
}

function environment(raw: Dict, frozen: Set<string>): EnvironmentConfig | null {
  const name = text(raw.nome);
  if (!name) return null;
  return {
    name,
    promotesFrom: text(raw.promove_de),
    automatic: raw.automatico === true,
    production: raw.producao === true,
    smoke: raw.smoke === true,
    approvers: strings(raw.aprovadores),
    acceptors: strings(raw.aceite),
    frozen: frozen.has(name),
  };
}

/** O que o portal usa do `hermes.yml` v2 (campos desconhecidos são ignorados). */
export function parseRepoConfig(source: string): RepoConfig {
  const root = parseYamlDict(source);
  const cycle = dict(root.ciclo);
  const frozen = new Set(list(dict(cycle.entrega).pausar).map(String));
  const security = dict(root.seguranca);
  return {
    product: text(root.produto),
    environments: list(cycle.ambientes)
      .map((raw) => environment(dict(raw), frozen))
      .filter((env): env is EnvironmentConfig => env !== null),
    securityLevel: securityLevel(security.nivel),
    securityMode: text(security.modo),
    smokeTargets: Object.keys(dict(dict(root.alvos).smoke)).sort(),
    engineRef: text(dict(root.engine).ref),
    devMode: devModeBlock(root.modo_dev),
  };
}

function isoDate(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const raw = text(value);
  return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

/** Bloco `modo_dev` (`expira`, `motivo`, `autoaprovacao`), ou `null` sem `expira` válida. */
function devModeBlock(value: unknown): DevMode | null {
  const devMode = dict(value);
  const expires = isoDate(devMode.expira);
  if (!expires) return null;
  return {
    expires,
    reason: text(devMode.motivo),
    selfApproval: devMode.autoaprovacao !== false,
  };
}

/** `governanca.modo_dev` do `hermes-org.yml`, ou `null` se não declarado. */
export function parseDevMode(source: string): DevMode | null {
  return devModeBlock(dict(parseYamlDict(source).governanca).modo_dev);
}

/** `governanca.modo_dev_no_repo` do `hermes-org.yml`: a org deixa cada repo ligar o seu. */
export function parseRepoDevModeAllowed(source: string): boolean {
  return dict(parseYamlDict(source).governanca).modo_dev_no_repo === true;
}

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** Uma entrada de `administradores`: `usuario` ou `org*time`; formato inválido vira `null`. */
export function parseAdminEntry(raw: unknown): AdminEntry | null {
  const value = text(raw);
  if (!value) return null;
  const parts = value.split("*");
  if (parts.length === 1) return LOGIN.test(value) ? { kind: "user", login: value } : null;
  const [org = "", team = ""] = parts;
  return parts.length === 2 && LOGIN.test(org) && SLUG.test(team)
    ? { kind: "team", org, team }
    : null;
}

/** `administradores` na raiz do `hermes-org.yml` (lista vazia se ausente). */
export function parseAdmins(source: string): AdminEntry[] {
  return list(parseYamlDict(source).administradores)
    .map(parseAdminEntry)
    .filter((entry): entry is AdminEntry => entry !== null);
}

const REPO_NAME = /^[A-Za-z0-9._-]+$/;

/**
 * `governanca.repositorios` do `hermes-org.yml` como `<owner>/<nome>`: `nome` é da org do
 * repositório de governança (`owner`); `outra-org/nome` fica como está. Inválidos ficam de fora.
 */
export function parseOrgRepositories(source: string, owner: string): string[] {
  return list(dict(parseYamlDict(source).governanca).repositorios).flatMap((raw) =>
    orgRepoEntry(raw, owner),
  );
}

function orgRepoEntry(raw: unknown, owner: string): string[] {
  const [org = "", name = "", ...rest] = text(raw)?.split("/") ?? [];
  if (rest.length > 0) return [];
  if (!name) return REPO_NAME.test(org) ? [`${owner}/${org}`] : [];
  return LOGIN.test(org) && REPO_NAME.test(name) ? [`${org}/${name}`] : [];
}

const CANDIDATE_TITLE = /^hermes: candidata ([1-9][0-9]*) para ([a-z0-9-]+) \(([0-9a-f]{7,40})\)/;
const PROMOTION_TITLE =
  /^hermes: promover ([a-z0-9-]+)(?: com a candidata ([1-9][0-9]*))? \(([0-9a-f]{7,40})\)/;
const ROLLBACK_TITLE =
  /^(?:hermes|chore\(hermes\)): rollback\b(?: ([a-z0-9-]+))?(?: \(([0-9a-f]{7,40})\))?/;

export interface ParsedTitle {
  kind: PromotionKind;
  environment: string | null;
  sha7: string | null;
  candidate: number | null;
}

const num = (value: string | undefined): number | null => (value ? Number(value) : null);

function parsed(
  kind: PromotionKind,
  environment: string | undefined,
  sha7: string | undefined,
  candidate: string | undefined,
): ParsedTitle {
  return { kind, environment: environment ?? null, sha7: sha7 ?? null, candidate: num(candidate) };
}

/** Tipo, ambiente e commit de um PR do Hermes pelo título; `null` se não for do Hermes. */
export function parsePromotionTitle(title: string): ParsedTitle | null {
  const candidate = CANDIDATE_TITLE.exec(title);
  if (candidate) return parsed("candidate", candidate[2], candidate[3], candidate[1]);
  const promotion = PROMOTION_TITLE.exec(title);
  if (promotion) return parsed("promotion", promotion[1], promotion[3], promotion[2]);
  const rollback = ROLLBACK_TITLE.exec(title);
  return rollback ? parsed("rollback", rollback[1], rollback[2], undefined) : null;
}

/** Número do PR no fim da primeira linha de um commit de squash (`… (#36)`). */
export function prNumberFromMessage(message: string): number | null {
  const match = /\(#(\d+)\)\s*$/.exec(message.split("\n")[0] ?? "");
  return match?.[1] ? Number(match[1]) : null;
}

/** Validade do modo dev do engine: ativo só até a data e nunca por mais de 90 dias. */
export const DEV_MODE_MAX_DAYS = 90;

export type DevModeStatus = "active" | "expired" | "too-long" | "off";

export function devModeStatus(devMode: DevMode | null, today: string): DevModeStatus {
  if (!devMode) return "off";
  if (devMode.expires < today) return "expired";
  const days = (Date.parse(devMode.expires) - Date.parse(today)) / 86_400_000;
  return days > DEV_MODE_MAX_DAYS ? "too-long" : "active";
}
