import { devModeStatus } from "@/lib/data/parse-delivery";
import type { DevMode } from "@/lib/data/delivery";

/**
 * Modo desenvolvimento efetivo de um repositório, com as mesmas regras do engine
 * (`effective_dev_mode`, ADR 0022): o da org vale primeiro; senão, o `modo_dev` do
 * `hermes.yml`, só se a org permitir (`governanca.modo_dev_no_repo`), até a data e nunca por
 * mais de 90 dias. `autoaprovacao: false` conta como não declarado.
 */
export type RepoDevModeKind =
  /** O `hermes.yml` não declara `modo_dev`. */
  | "none"
  /** O modo da org está ativo e vale para o repo; o `modo_dev` do repo não muda nada. */
  | "org"
  /** O `modo_dev` do repo vale (DEV001). */
  | "active"
  /** A org não permite modo por repo (DEV004). */
  | "not-allowed"
  /** Expirou (DEV002). */
  | "expired"
  /** Validade acima de 90 dias (DEV003). */
  | "too-long";

export interface RepoDevModeState {
  kind: RepoDevModeKind;
  /** Regra do engine que explica o estado do bloco do repo; `null` sem bloco ou com a org ativa. */
  rule: "DEV001" | "DEV002" | "DEV003" | "DEV004" | null;
  /** O autor pode aprovar a própria promoção de produção (modo da org ou do repo ativo). */
  effective: boolean;
  /** Bloco declarado no `hermes.yml` (`null` em `none`). */
  declared: DevMode | null;
}

export interface DevModeSources {
  org: DevMode | null;
  repo: DevMode | null;
  repoAllowed: boolean;
}

const selfApproving = (devMode: DevMode | null): DevMode | null =>
  devMode?.selfApproval === false ? null : devMode;

export function repoDevMode(sources: DevModeSources, today: string): RepoDevModeState {
  const org = selfApproving(sources.org);
  const repo = selfApproving(sources.repo);
  const orgActive = devModeStatus(org, today) === "active";
  if (!repo) return { kind: "none", rule: null, effective: orgActive, declared: null };
  if (orgActive) return { kind: "org", rule: null, effective: true, declared: repo };
  if (!sources.repoAllowed) {
    return { kind: "not-allowed", rule: "DEV004", effective: false, declared: repo };
  }
  const status = devModeStatus(repo, today);
  if (status === "expired") {
    return { kind: "expired", rule: "DEV002", effective: false, declared: repo };
  }
  if (status === "too-long") {
    return { kind: "too-long", rule: "DEV003", effective: false, declared: repo };
  }
  return { kind: "active", rule: "DEV001", effective: true, declared: repo };
}
