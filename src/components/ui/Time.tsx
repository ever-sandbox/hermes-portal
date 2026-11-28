import { formatDateTime, formatRelative } from "@/lib/format";

/** Data relativa ("há 2 horas") com a data completa em UTC no title e no `dateTime`. */
export function Time({ iso, now = Date.now() }: { iso: string | null; now?: number }) {
  if (!iso) return <span className="muted">sem data</span>;
  return (
    <time dateTime={iso} title={formatDateTime(iso)} className="num">
      {formatRelative(iso, now)}
    </time>
  );
}
