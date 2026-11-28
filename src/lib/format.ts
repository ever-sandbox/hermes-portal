const DATE_TIME = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "UTC",
});

/** Data e hora em UTC, para a página não depender do fuso do servidor. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return "sem data";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "data inválida" : `${DATE_TIME.format(date)} UTC`;
}

export function shortSha(sha: string): string {
  return sha.slice(0, 7);
}

/** `sha256:abcdef…` encurtado para leitura; o valor completo vai no title. */
export function shortDigest(digest: string): string {
  const [algo, hex = ""] = digest.split(":");
  return `${algo}:${hex.slice(0, 12)}`;
}

export function durationMs(startIso: string, endIso: string): number {
  return Math.max(0, new Date(endIso).getTime() - new Date(startIso).getTime());
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds}s`;
  return `${minutes}min ${String(seconds).padStart(2, "0")}s`;
}

/** `plural(2, "execução", "execuções")` → "2 execuções". */
export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

const RELATIVE = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** "há 3 horas", relativo a `now` (passado explicitamente para ser testável). */
export function formatRelative(iso: string | null, now: number): string {
  if (!iso) return "sem data";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "data inválida";
  const diff = time - now;
  for (const [unit, size] of UNITS) {
    if (Math.abs(diff) >= size) return RELATIVE.format(Math.round(diff / size), unit);
  }
  return "agora há pouco";
}
