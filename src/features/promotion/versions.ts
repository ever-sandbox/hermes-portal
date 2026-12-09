import type { DeliveryCell } from "@/features/delivery/derive";
import type { CandidateView } from "@/features/releases/candidates";
import { shortDigest } from "@/lib/format";

/**
 * Versão de uma célula (target × ambiente) em linguagem simples:
 * - `release`: versão liberada em produção (`v1.4.0`);
 * - `rc`: candidata a release, congelada para produção (`v1.5.0-rc.2` ou só `rc.2`);
 * - `build`: versão do build que ainda não virou candidata (`v1.5.0`);
 * - `none`: sem versão (engine antigo); mostra o digest curto.
 */
export type VersionKind = "release" | "rc" | "build" | "none";

export interface VersionInfo {
  label: string;
  kind: VersionKind;
  digest: string | null;
  /** Número da candidata (rc.N), se o digest pertence a uma candidata ainda não liberada. */
  candidate: number | null;
  /** Commit curto do build; mostrado no lugar de "sem versão" (`build e6f9f84`). */
  build?: string | null;
}

/** `1.4.0` → `v1.4.0`; mantém o que já tiver `v` ou não for SemVer. */
export function semver(version: string): string {
  return /^\d+\.\d+\.\d+/.test(version) ? `v${version}` : version;
}

const OPEN_CANDIDATE = new Set(["awaiting", "accepted"]);

/** Candidata ainda não liberada que congelou este digest (para mostrar `rc.N`). */
export function openCandidateFor(
  candidates: CandidateView[],
  target: string,
  digest: string | null,
): CandidateView | null {
  if (!digest) return null;
  return (
    candidates.find(
      (c) =>
        OPEN_CANDIDATE.has(c.state) &&
        c.targets.some((t) => t.target === target && t.digest === digest),
    ) ?? null
  );
}

function rcLabel(version: string | null, candidate: number): string {
  if (!version) return `rc.${candidate}`;
  return version.includes("-") ? semver(version) : `${semver(version)}-rc.${candidate}`;
}

function plainVersion(
  version: string | null,
  digest: string,
  production: boolean,
  build: string | null,
): VersionInfo {
  if (!version) {
    const label = build ? `build ${build}` : "sem versão";
    return { label, kind: "none", digest, candidate: null, build };
  }
  const kind = /-rc\.\d+$/.test(version) ? "rc" : production ? "release" : "build";
  return { label: semver(version), kind, digest, candidate: null };
}

/** Versão de uma célula; em produção é `release`, fora dela pode ser `rc` ou `build`. */
export function versionOf(
  cell:
    | (Pick<DeliveryCell, "target" | "digest" | "version"> & { buildSha?: string | null })
    | undefined,
  production: boolean,
  candidates: CandidateView[],
): VersionInfo {
  if (!cell?.digest) return { label: "sem imagem", kind: "none", digest: null, candidate: null };
  const open = production ? null : openCandidateFor(candidates, cell.target, cell.digest);
  const build = cell.buildSha ? cell.buildSha.slice(0, 7) : null;
  if (!open) return plainVersion(cell.version, cell.digest, production, build);
  return {
    label: rcLabel(cell.version, open.number),
    kind: "rc",
    digest: cell.digest,
    candidate: open.number,
  };
}

/** Texto curto "v1.4.0", "build e6f9f84" ou "sem versão (sha256:abc…)". */
export function versionText(info: VersionInfo): string {
  if (info.kind === "none" && info.digest && !info.build) {
    return `sem versão (${shortDigest(info.digest)})`;
  }
  return info.label;
}
