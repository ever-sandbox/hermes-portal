import { Badge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { formatDateTime } from "@/lib/format";
import type { Release } from "@/lib/data/types";

export function ReleaseList({ releases }: { releases: Release[] }) {
  if (releases.length === 0) return <EmptyState>Nenhuma release publicada.</EmptyState>;
  return (
    <ul className="plain">
      {releases.map((release) => (
        <li key={release.tag} className="card">
          <div className="row">
            <strong>{release.name}</strong>
            <code className="mono">{release.tag}</code>
            {release.prerelease ? (
              <Badge tone="warn">candidata</Badge>
            ) : (
              <Badge tone="ok">liberada</Badge>
            )}
            <span className="muted">{formatDateTime(release.publishedAt)}</span>
            {release.url && <a href={release.url}>ver no GitHub</a>}
          </div>
          {release.body && <pre className="mono release-body">{release.body}</pre>}
        </li>
      ))}
    </ul>
  );
}
