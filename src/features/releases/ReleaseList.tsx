import { ExternalLink, Tag as TagIcon } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Time } from "@/components/ui/Time";
import type { Release } from "@/lib/data/types";
import { monorepoHref } from "@/lib/routes";

export interface ReleaseRow extends Release {
  monorepo?: string;
}

export function ReleaseList({ releases }: { releases: ReleaseRow[] }) {
  if (releases.length === 0) {
    return (
      <EmptyState icon={TagIcon} title="Nenhuma release publicada">
        Candidatas (rc) e versões liberadas aparecem aqui quando forem criadas no GitHub.
      </EmptyState>
    );
  }
  return (
    <ul className="item-list">
      {releases.map((release) => (
        <li key={`${release.monorepo ?? ""}-${release.tag}`}>
          <div className="item-head">
            <strong className="item-title">{release.name}</strong>
            <code className="subtle">{release.tag}</code>
            {release.prerelease ? (
              <StatusPill tone="warn">candidata</StatusPill>
            ) : (
              <StatusPill tone="ok">liberada</StatusPill>
            )}
            {release.monorepo && (
              <Link href={monorepoHref(release.monorepo)}>{release.monorepo}</Link>
            )}
            <span className="subtle">
              <Time iso={release.publishedAt} />
            </span>
            {release.url && (
              <a href={release.url} rel="noreferrer" className="row">
                <ExternalLink size={14} aria-hidden /> GitHub
              </a>
            )}
          </div>
          {release.body && <pre className="release-body">{release.body}</pre>}
        </li>
      ))}
    </ul>
  );
}
