import type {
  DeliveryData,
  EnvironmentConfig,
  Overlay,
  OverlayChange,
  PromotionPullRequest,
  RunRecord,
} from "@/lib/data/types";
import { overlayFile } from "@/lib/data/parse-delivery";
import { runIdFromUrl, type OverlayOrigin } from "@/lib/data/releases";
import type { CandidateView } from "@/features/releases/candidates";
import type { SmokeEntry } from "@/lib/contracts";

/** O que está num ambiente para um target, e por quê. */
export interface DeliveryCell {
  target: string;
  environment: string;
  overlay: string;
  image: string | null;
  digest: string | null;
  /** Execução de push que publicou este digest (pela origem do overlay ou pelos relatórios). */
  build: RunRecord | null;
  /** `hermes-origem.yaml` do overlay (engine v0.12+): commit e execução do build. */
  origin: OverlayOrigin | null;
  /** Commit do build: da origem, senão do relatório encontrado. */
  buildSha: string | null;
  /** Imagem assinada (cosign keyless): da origem, senão do relatório; `null` sem dados. */
  signed: boolean | null;
  /** Versão SemVer do build: da origem, senão do artefato no relatório (engine v0.17+). */
  version: string | null;
  /** Candidata aceita que levou este digest ao ambiente (ADR 0012), se houver. */
  candidate: CandidateView | null;
  change: OverlayChange | null;
  /** PR que levou o digest ao ambiente (promoção ou rollback). */
  pullRequest: PromotionPullRequest | null;
  rollback: boolean;
  /** PR aberto que vai trocar este digest (altera o overlay deste target neste ambiente). */
  incoming: PromotionPullRequest | null;
  /** Mesmo digest do ambiente anterior; `null` no primeiro ambiente ou sem digest. */
  matchesPrevious: boolean | null;
  /** Smoke roda neste ambiente para este target (`smoke: true` + `alvos.smoke`). */
  smoke: boolean;
  /** Resultado do smoke gravado pelo push que mergeou a promoção (engine v0.12+). */
  smokeResult: SmokeEntry | null;
}

/** Execução de push que publicou o digest do target (a mais antiga, se houver várias). */
export function buildFor(runs: RunRecord[], target: string, digest: string | null) {
  if (!digest) return null;
  const matches = runs.filter(
    (run) =>
      run.report.run.event === "push" &&
      (run.report.artifacts ?? []).some((a) => a.target === target && a.digest === digest),
  );
  return matches.at(-1) ?? null;
}

const ROLLBACK_SUBJECT = /^(hermes|chore\(hermes\)): rollback/;

function isRollback(pr: PromotionPullRequest | null, change: OverlayChange | null): boolean {
  return pr ? pr.kind === "rollback" : ROLLBACK_SUBJECT.test(change?.message ?? "");
}

function sameDigest(previous: DeliveryCell | null, digest: string | null): boolean | null {
  return previous?.digest && digest ? previous.digest === digest : null;
}

function overlayFor(data: DeliveryData, target: string, env: string): Overlay {
  const found = data.overlays.find((o) => o.target === target && o.environment === env);
  return (
    found ?? {
      target,
      environment: env,
      path: overlayFile(target, env),
      image: null,
      digest: null,
      change: null,
      origin: null,
    }
  );
}

function signedIn(run: RunRecord, target: string, digest: string | null): boolean {
  const artifact = (run.report.artifacts ?? []).find(
    (a) => a.target === target && a.digest === digest,
  );
  return artifact?.signed === true;
}

function isIncoming(pr: PromotionPullRequest, target: string, env: string): boolean {
  return pr.state === "open" && pr.environment === env && pr.targets.includes(target);
}

/** Smoke do target no ambiente, do relatório do push que mergeou a mudança do overlay. */
function smokeOf(runs: RunRecord[], change: OverlayChange | null, target: string, env: string) {
  if (!change) return null;
  const run = runs.find((r) => r.report.run.sha === change.sha && r.report.smoke);
  return run?.report.smoke?.find((s) => s.target === target && s.environment === env) ?? null;
}

function runFromOrigin(runs: RunRecord[], origin: OverlayOrigin | null): RunRecord | null {
  const runId = runIdFromUrl(origin?.runUrl ?? null);
  return runs.find((run) => run.id === runId) ?? null;
}

function versionOf(
  origin: OverlayOrigin | null,
  build: RunRecord | null,
  target: string,
  digest: string | null,
): string | null {
  if (origin?.version) return origin.version;
  const artifacts = build?.report.artifacts ?? [];
  return artifacts.find((a) => a.target === target && a.digest === digest)?.version ?? null;
}

/** Build pela origem do overlay (fonte primária) ou pela busca nos relatórios. */
function buildOf(
  runs: RunRecord[],
  target: string,
  digest: string | null,
  origin: OverlayOrigin | null,
) {
  const build = runFromOrigin(runs, origin) ?? buildFor(runs, target, digest);
  const fromReport = build ? signedIn(build, target, digest) : null;
  return {
    build,
    buildSha: origin?.commit ?? build?.report.run.sha ?? null,
    signed: origin?.signed ?? fromReport,
    version: versionOf(origin, build, target, digest),
  };
}

/** Origem só vale para o digest que descreve (origem velha ao lado de outro digest é ignorada). */
export function originOf(
  origin: OverlayOrigin | null,
  digest: string | null,
): OverlayOrigin | null {
  return origin && digest && origin.digest === digest ? origin : null;
}

export function cellFor(
  target: string,
  env: EnvironmentConfig,
  previous: DeliveryCell | null,
  data: DeliveryData,
  runs: RunRecord[],
): DeliveryCell {
  const overlay = overlayFor(data, target, env.name);
  const { path, image, digest, change } = overlay;
  const origin = originOf(overlay.origin, digest);
  const pullRequest = data.promotions.find((p) => p.number === change?.prNumber) ?? null;
  return {
    target,
    environment: env.name,
    overlay: path,
    image,
    digest,
    origin,
    ...buildOf(runs, target, digest, origin),
    candidate: null,
    change,
    pullRequest,
    rollback: isRollback(pullRequest, change),
    incoming: data.promotions.find((p) => isIncoming(p, target, env.name)) ?? null,
    matchesPrevious: sameDigest(previous, digest),
    smoke: env.smoke && Boolean(data.config?.smokeTargets.includes(target)),
    smokeResult: smokeOf(runs, change, target, env.name),
  };
}
