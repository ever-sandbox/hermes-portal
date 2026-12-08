import { OctagonAlert } from "lucide-react";
import Link from "next/link";
import { CopyText } from "@/components/ui/CopyText";
import { Time } from "@/components/ui/Time";
import { mainRedRule, mainRedText, type MainRed } from "@/lib/data/main-state";
import type { Monorepo } from "@/lib/data/types";
import { monorepoHref } from "@/lib/routes";
import { loadMainHealth, mainRedMode } from "./load";

/** "main vermelha há 23 minutos desde abc1234 (feat: x (#12)) — só entram PRs fix/revert." */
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
        <strong>main vermelha</strong>{" "}
        {red.at && (
          <>
            (<Time iso={red.at} />){" "}
          </>
        )}
        desde{" "}
        <a href={`https://github.com/${repo}/commit/${red.since}`} rel="noreferrer" target="_blank">
          <span className="mono">{sha7}</span>
        </a>
        {culprit && <> ({culprit})</>} — {mainRedRule(mode)}.
      </p>
      <p className="subtle">
        Para destravar: <CopyText value={fix} display={fix} kind="comando" /> num PR{" "}
        <span className="mono">revert: …</span> (ou corrija num PR{" "}
        <span className="mono">fix: …</span>
        ).
      </p>
    </>
  );
}

/** Faixa no topo das páginas do monorepo quando o `Hermes CI` da ponta da main falhou. */
export async function MainRedBanner({ monorepo }: { monorepo: Monorepo }) {
  const health = await loadMainHealth(monorepo.name);
  if (!health?.red) return null;
  const mode = await mainRedMode(monorepo.name);
  return (
    <div className="notice notice-bad" role="alert">
      <OctagonAlert size={16} aria-hidden />
      <div>
        <MainRedLine red={health} mode={mode} repo={monorepo.repo} />
      </div>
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
            </p>
            <MainRedLine red={health} mode={modes[i] ?? null} repo={monorepo.repo} />
          </div>
        ))}
      </div>
    </div>
  );
}
