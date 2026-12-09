import { OctagonAlert } from "lucide-react";
import Link from "next/link";
import { CopyText } from "@/components/ui/CopyText";
import { RuleRef } from "@/components/ui/RuleRef";
import { Term } from "@/components/ui/Term";
import { Time } from "@/components/ui/Time";
import { mainRedRule, mainRedText, type MainRed } from "@/lib/data/main-state";
import type { Monorepo } from "@/lib/data/types";
import { monorepoHref } from "@/lib/routes";
import { loadMainHealth, mainRedMode } from "./load";

/** Título da faixa: "A main está vermelha (há 3 dias)". */
function MainRedTitle({ red }: { red: MainRed }) {
  return (
    <strong>
      A main está vermelha
      {red.at && (
        <>
          {" "}
          (<Time iso={red.at} />)
        </>
      )}
    </strong>
  );
}

/** Detalhes: o commit culpado, o que a regra faz e como destravar. */
export function MainRedLine({
  red,
  mode,
  repo,
}: {
  red: MainRed;
  mode: string | null;
  repo: string;
}) {
  const { sha7, culprit, fix } = mainRedText(red);
  return (
    <>
      <p>
        Commit{" "}
        <a href={`https://github.com/${repo}/commit/${red.since}`} rel="noreferrer" target="_blank">
          <span className="mono">{sha7}</span>
        </a>
        {culprit && <> — {culprit}</>}
      </p>
      <p>
        Desfazer: copie <CopyText value={fix} display={fix} kind="comando" /> e abra um PR com
        título <span className="mono">revert: …</span>; ou corrija num PR{" "}
        <span className="mono">fix: …</span>.
      </p>
      <p className="subtle">
        <Term label={mainRedRule(mode)}>Por que importa</Term> · <RuleRef id="TBD003" />
      </p>
    </>
  );
}

/**
 * Faixa no topo das páginas do monorepo quando o `Hermes CI` da ponta da main falhou. Na visão
 * geral vem aberta; nas outras páginas, uma linha com "ver detalhes".
 */
export async function MainRedBanner({
  monorepo,
  compact = true,
}: {
  monorepo: Monorepo;
  compact?: boolean;
}) {
  const health = await loadMainHealth(monorepo.name);
  if (!health?.red) return null;
  const mode = await mainRedMode(monorepo.name);
  return (
    <div className="notice notice-bad main-red" role="alert">
      <OctagonAlert size={16} aria-hidden />
      <details open={!compact}>
        <summary>
          <MainRedTitle red={health} /> <span className="subtle main-red-more">ver detalhes</span>
        </summary>
        <MainRedLine red={health} mode={mode} repo={monorepo.repo} />
      </details>
    </div>
  );
}

/** Na lista de monorepos: um aviso por monorepo com a main vermelha. */
export async function MainRedList({ monorepos }: { monorepos: Monorepo[] }) {
  const healths = await Promise.all(monorepos.map((m) => loadMainHealth(m.name)));
  const red = monorepos.flatMap((m, i) => {
    const health = healths[i];
    return health?.red ? [{ monorepo: m, health }] : [];
  });
  if (red.length === 0) return null;
  const modes = await Promise.all(red.map(({ monorepo }) => mainRedMode(monorepo.name)));
  return (
    <div className="notice notice-bad" role="alert">
      <OctagonAlert size={16} aria-hidden />
      <div className="stack-xs">
        {red.map(({ monorepo, health }, i) => (
          <div key={monorepo.name}>
            <p>
              <Link href={monorepoHref(monorepo.name)}>
                <strong>{monorepo.name}</strong>
              </Link>
              : <MainRedTitle red={health} />
            </p>
            <MainRedLine red={health} mode={modes[i] ?? null} repo={monorepo.repo} />
          </div>
        ))}
      </div>
    </div>
  );
}
