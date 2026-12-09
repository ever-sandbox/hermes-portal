import { ArrowRight, Inbox, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { loadGovernance, repoDevModeFor } from "@/features/governance/load";
import { inScope } from "@/features/monorepos/attention";
import { loadPortal } from "@/features/monorepos/load";
import { MonorepoTiles } from "@/features/monorepos/MonorepoTiles";
import { REQUESTS_HOME } from "@/features/new-repo/routes";
import { MainRedList } from "@/features/trunk/MainRedBanner";
import { getBrand } from "@/lib/brand/manifest";
import { viewerSource } from "@/lib/data";
import { MONOREPOS_HOME } from "@/lib/routes";
import { FirstSteps } from "./FirstSteps";
import { FirstVisit } from "./FirstVisit";
import { myTeams, type MyTeams } from "./my-teams";

/** Uma frase sobre de onde vem a lista "Meus repositórios". */
function scopeNote(mine: MyTeams, filtered: boolean): string {
  if (!mine.login) return "Sem login com GitHub, o portal não sabe quem você é: mostramos todos.";
  if (!filtered) return "Você não está em nenhum time dono de repositório: mostramos todos.";
  return `Dos seus times: ${mine.teams.map((t) => t.name).join(", ")}.`;
}

/**
 * Início do portal: o que é o Hermes, a faixa de primeira visita, as entradas para criar
 * repositório e os repositórios dos times de quem está vendo.
 */
export async function HomeView() {
  const [portal, governance, source] = await Promise.all([
    loadPortal(),
    loadGovernance(),
    viewerSource(),
  ]);
  const mine = await myTeams(source, portal.teams);
  const slugs = mine.teams.map((t) => t.slug);
  const filtered = slugs.length > 0;
  const repos = filtered ? inScope(portal.monorepos, slugs) : portal.monorepos;
  const devModes = Object.fromEntries(
    repos.map((m) => [m.monorepo.name, repoDevModeFor(governance, m.delivery.config)]),
  );
  return (
    <div className="stack">
      <section className="home-hero" aria-labelledby="home-title">
        <p className="overview-eyebrow">{getBrand().name}</p>
        <h1 id="home-title">Do PR até produção, sem adivinhar</h1>
        <p className="home-lead">
          O Hermes confere cada pull request (o check <strong>Hermes CI</strong>) e leva a versão
          aprovada de ambiente em ambiente, sempre por PR. Este portal mostra onde está cada
          repositório: o que passou, o que reprovou e por quê, e o que está em cada ambiente.
        </p>
        <div className="row home-actions">
          <ButtonLink href="/novo/monorepo" variant="primary">
            <Plus size={16} aria-hidden /> Criar monorepo
          </ButtonLink>
          <ButtonLink href="/novo/single">
            <Plus size={16} aria-hidden /> Criar single repo
          </ButtonLink>
          <ButtonLink href={REQUESTS_HOME} variant="ghost">
            <Inbox size={16} aria-hidden /> Meus pedidos
          </ButtonLink>
        </div>
      </section>
      <FirstVisit>
        <FirstSteps />
      </FirstVisit>
      <Suspense fallback={null}>
        <MainRedList monorepos={repos.map((m) => m.monorepo)} />
      </Suspense>
      <section className="stack-sm" aria-labelledby="mine-title">
        <div className="row-between">
          <h2 id="mine-title">Meus repositórios</h2>
          <Link href={MONOREPOS_HOME} className="row">
            Ver todos os repositórios <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
        <p className="muted">{scopeNote(mine, filtered)}</p>
        <MonorepoTiles
          summaries={repos.map((m) => m.summary)}
          now={Date.now()}
          devModes={devModes}
        />
      </section>
    </div>
  );
}
