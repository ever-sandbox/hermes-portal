import { shortDigest, shortSha } from "@/lib/format";

export function Digest({ digest }: { digest: string }) {
  return (
    <code className="mono" title={digest}>
      {shortDigest(digest)}
    </code>
  );
}

export function Sha({ sha }: { sha: string }) {
  return (
    <code className="mono" title={sha}>
      {shortSha(sha)}
    </code>
  );
}
