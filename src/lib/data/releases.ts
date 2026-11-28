import { parse } from "yaml";

/**
 * Candidata e aceite (UAT, ADR 0012 do engine): o conjunto que vai para produção é congelado
 * em `infra/releases/candidata-<N>.yaml` e aceito num PR; o PR de produção grava
 * `infra/releases/aceite-candidata-<N>.yaml`. E a origem de cada overlay
 * (`hermes-origem.yaml`, engine v0.12+).
 */

export const RELEASES_DIR = "infra/releases";

export interface CandidateTarget {
  target: string;
  image: string | null;
  digest: string;
}

/** Manifesto da candidata (imutável depois do merge). */
export interface CandidateManifest {
  number: number;
  from: string;
  to: string;
  commit: string | null;
  targets: CandidateTarget[];
  /** `true` se está no branch padrão; `false` se lido da branch de um PR aberto. */
  merged: boolean;
  /** PR de onde o manifesto veio (candidata mergeada: último commit no arquivo). */
  prNumber: number | null;
}

/** Registro do aceite, gravado pelo PR de produção. */
export interface CandidateAcceptance {
  number: number;
  result: string;
  manifestSha256: string | null;
  /** PR da candidata onde o aceite foi dado. */
  pr: number | null;
  acceptedBy: string[];
  /** PR de produção que gravou o registro (último commit no arquivo). */
  prodPrNumber: number | null;
}

/** `hermes-origem.yaml`: de onde veio o digest do overlay (gravado na primeira promoção). */
export interface OverlayOrigin {
  target: string | null;
  image: string | null;
  digest: string | null;
  commit: string | null;
  runUrl: string | null;
  signed: boolean | null;
  /** Candidata que trouxe o digest (engine v0.14+, só em produção). */
  candidate: number | null;
}

const CANDIDATE_FILE = /^infra\/releases\/candidata-([1-9][0-9]*)\.yaml$/;
const ACCEPTANCE_FILE = /^infra\/releases\/aceite-candidata-([1-9][0-9]*)\.yaml$/;

export function parseCandidateFile(path: string): number | null {
  const match = CANDIDATE_FILE.exec(path);
  return match?.[1] ? Number(match[1]) : null;
}

export function parseAcceptanceFile(path: string): number | null {
  const match = ACCEPTANCE_FILE.exec(path);
  return match?.[1] ? Number(match[1]) : null;
}

type Dict = Record<string, unknown>;
const dict = (v: unknown): Dict =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Dict) : {};
const text = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null;
const int = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : Number(text(v));
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** Manifesto `candidata-<N>.yaml`; `null` se não tiver número nem alvos legíveis. */
export function parseCandidate(
  source: string,
  extra: { merged: boolean; prNumber: number | null },
): CandidateManifest | null {
  const doc = dict(parse(source));
  const number = int(doc.candidata);
  if (number === null) return null;
  const targets = Object.entries(dict(doc.alvos)).flatMap(([target, raw]) => {
    const digest = text(dict(raw).digest);
    return digest ? [{ target, image: text(dict(raw).imagem), digest }] : [];
  });
  return {
    number,
    from: text(doc.de) ?? "?",
    to: text(doc.para) ?? "?",
    commit: text(doc.commit),
    targets: targets.sort((a, b) => a.target.localeCompare(b.target)),
    ...extra,
  };
}

/** Registro `aceite-candidata-<N>.yaml`. */
export function parseAcceptance(
  source: string,
  prodPrNumber: number | null,
): CandidateAcceptance | null {
  const doc = dict(parse(source));
  const number = int(doc.candidata);
  if (number === null) return null;
  const by = Array.isArray(doc.aceita_por) ? doc.aceita_por : [];
  return {
    number,
    result: text(doc.resultado) ?? "aceita",
    manifestSha256: text(doc.manifesto_sha256),
    pr: int(doc.pr),
    acceptedBy: by.flatMap((u) => text(u) ?? []),
    prodPrNumber,
  };
}

/** `hermes-origem.yaml` do overlay. */
export function parseOrigin(source: string): OverlayOrigin {
  const doc = dict(parse(source));
  return {
    target: text(doc.alvo),
    image: text(doc.imagem),
    digest: text(doc.digest),
    commit: text(doc.commit),
    runUrl: text(doc.execucao),
    signed: typeof doc.assinada === "boolean" ? doc.assinada : null,
    candidate: int(doc.candidata),
  };
}

/** ID da execução do GitHub Actions numa URL `…/actions/runs/<id>`. */
export function runIdFromUrl(url: string | null): string | null {
  return url ? (/\/actions\/runs\/(\d+)/.exec(url)?.[1] ?? null) : null;
}
