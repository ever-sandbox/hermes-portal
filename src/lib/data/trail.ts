/**
 * "Caminho até produção" (engine v0.40.0, ADR 0034): o Hermes mantém, no PR de código, um
 * comentário marcado com `<!-- hermes:caminho -->` dizendo em que etapa a mudança está
 * (`código ✅ → dev ✅ → homolog ⏳ → candidata ○ → prod ○`) e o próximo passo. O portal lê esse
 * comentário (não refaz a conta do git) e o mostra igual.
 */

export const TRAIL_MARKER = "<!-- hermes:caminho -->";

export type StageMark = "done" | "waiting" | "todo";

export interface TrailStage {
  label: string;
  mark: StageMark;
}

export interface TrailVersion {
  target: string;
  /** `null` = ainda em nenhum ambiente. */
  version: string | null;
}

export interface Trail {
  stages: TrailStage[];
  /** O que a próxima etapa espera e de quem (`null` quando chegou a produção). */
  next: string | null;
  arrived: boolean;
  versions: TrailVersion[];
  commit: string | null;
  /** Quando o Hermes atualizou o comentário e o link dele. */
  updatedAt: string | null;
  url: string | null;
}

const MARKS: Record<string, StageMark> = { "✅": "done", "⏳": "waiting", "○": "todo" };
const STAGE = /^(.+?) (✅|⏳|○)(?: .*)?$/;
const PATH_LINE = /^\*\*(.+→.+)\*\*$/;
const NEXT = /^\*\*Próximo passo:\*\*\s*(.+?)\.?\s*$/;
const ARRIVED = /^\*\*Chegou [aà] produção\.\*\*/;
const VERSION_ROW = /^\| `([^`]+)` \| (.+?) \|$/;
const KICKER = /commit ([0-9a-f]{7,40})\b/;

function parseStages(line: string): TrailStage[] | null {
  const stages: TrailStage[] = [];
  for (const part of line.split(" → ")) {
    const match = STAGE.exec(part.trim());
    const mark = match?.[2] ? MARKS[match[2]] : undefined;
    if (!match?.[1] || !mark) return null;
    stages.push({ label: match[1], mark });
  }
  return stages.length >= 2 ? stages : null;
}

/** Texto do próximo passo sem Markdown (crases); menções `@login` ficam como estão. */
function plain(text: string): string {
  return text.replace(/`/g, "").replace(/\\\|/g, "|").trim();
}

function firstMatch(lines: string[], pattern: RegExp): string | null {
  for (const line of lines) {
    const match = pattern.exec(line);
    if (match?.[1]) return match[1];
  }
  return null;
}

function versionsOf(lines: string[]): TrailVersion[] {
  return lines.flatMap((line) => {
    const row = VERSION_ROW.exec(line);
    if (!row?.[1] || !row[2]) return [];
    const version = plain(row[2]);
    return [{ target: row[1], version: version === "—" ? null : version }];
  });
}

/** Lê o corpo do comentário; `null` se não for o comentário do caminho do Hermes. */
export function parseTrail(body: string): Omit<Trail, "updatedAt" | "url"> | null {
  if (!body.trimStart().startsWith(TRAIL_MARKER)) return null;
  const lines = body.split(/\r?\n/).map((line) => line.trim());
  const path = firstMatch(lines, PATH_LINE);
  const stages = path ? parseStages(path) : null;
  if (!stages) return null;
  const next = firstMatch(lines, NEXT);
  return {
    stages,
    next: next ? plain(next) : null,
    arrived: lines.some((line) => ARRIVED.test(line)),
    versions: versionsOf(lines),
    commit: KICKER.exec(body)?.[1] ?? null,
  };
}

/** Comentário cru da API de issues (só o que o portal usa). */
export interface RawComment {
  body?: string | null;
  html_url?: string;
  updated_at?: string;
  author_association?: string;
  user?: { type?: string } | null;
}

/** O Hermes comenta com o app (bot) ou com o token de alguém da org (PAT de reserva). */
const TRUSTED = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

function trusted(comment: RawComment): boolean {
  return comment.user?.type === "Bot" || TRUSTED.has(comment.author_association ?? "");
}

/** O comentário do caminho mais recente, de autor confiável; `null` se não houver. */
export function pickTrail(comments: RawComment[]): Trail | null {
  let best: Trail | null = null;
  for (const comment of comments.filter(trusted)) {
    const parsed = parseTrail(comment.body ?? "");
    const updatedAt = comment.updated_at ?? null;
    if (!parsed || (best && (best.updatedAt ?? "") > (updatedAt ?? ""))) continue;
    best = { ...parsed, updatedAt, url: comment.html_url ?? null };
  }
  return best;
}

/** Etapa em que a mudança espera (`null` quando chegou ao fim). */
export function waitingStage(trail: Pick<Trail, "stages">): TrailStage | null {
  return trail.stages.find((s) => s.mark === "waiting") ?? null;
}

/** `etapa 3/5 · root 0.3.0 → 0.3.1` do fim do título de um PR do Hermes (v0.40.0+). */
export interface TitleStep {
  step: number;
  total: number;
  /** O que muda (`root 0.3.0 → 0.3.1`), se o título disser. */
  moves: string | null;
}

const TITLE_STEP = / · etapa ([1-9][0-9]*)\/([1-9][0-9]*)(?: · (.+))?$/;

export function parseTitleStep(title: string): TitleStep | null {
  const match = TITLE_STEP.exec(title);
  if (!match?.[1] || !match[2]) return null;
  return { step: Number(match[1]), total: Number(match[2]), moves: match[3]?.trim() || null };
}

/**
 * O próximo passo espera quem está no portal? Quando o texto do Hermes a menciona (`@login`) ou
 * pede "qualquer pessoa com acesso de escrita" e ela escreve no repositório.
 */
export function trailWaitsFor(
  trail: Pick<Trail, "next">,
  viewer: { login: string; canWrite: boolean } | null,
): boolean {
  if (!trail.next || !viewer) return false;
  const login = viewer.login.replace(/[^A-Za-z0-9-]/g, "");
  if (login && new RegExp(`@${login}(?![\\w/-])`, "i").test(trail.next)) return true;
  return viewer.canWrite && trail.next.includes("acesso de escrita");
}
