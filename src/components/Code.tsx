import { CopyText } from "@/components/ui/CopyText";
import { shortDigest, shortSha } from "@/lib/format";

export function Digest({ digest }: { digest: string }) {
  return <CopyText value={digest} display={shortDigest(digest)} kind="digest" />;
}

export function Sha({ sha }: { sha: string }) {
  return <CopyText value={sha} display={shortSha(sha)} kind="commit" />;
}
