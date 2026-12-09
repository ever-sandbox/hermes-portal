import { Digest } from "@/components/Code";
import { Term } from "@/components/ui/Term";
import { GLOSSARY } from "./glossary";
import type { VersionInfo } from "./versions";

/** Versão (v1.4.0, v1.5.0-rc.2, rc.N ou "sem versão") com a explicação do termo. */
export function VersionBadge({ info }: { info: VersionInfo }) {
  if (!info.digest) return <span className="muted">sem imagem</span>;
  if (info.kind === "none") {
    return (
      <Term label={GLOSSARY.noVersion}>
        <span className="version version-none">{info.label}</span>
      </Term>
    );
  }
  const badge = <span className={`version version-${info.kind} mono`}>{info.label}</span>;
  return info.kind === "rc" ? <Term label={GLOSSARY.rc}>{badge}</Term> : badge;
}

/** Versão e, embaixo, o digest curto (copiável). */
export function VersionWithDigest({ info }: { info: VersionInfo }) {
  return (
    <span className="stack-xs">
      <VersionBadge info={info} />
      {info.digest && <Digest digest={info.digest} />}
    </span>
  );
}
