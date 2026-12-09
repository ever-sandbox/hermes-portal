import { ArrowLeft, Database, ExternalLink, GitBranch } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { viewerSource } from "@/lib/data";
import { newRepoUrl, type RepoRequestDetail } from "@/lib/data/repo-requests";
import { monorepoHref } from "@/lib/routes";
import { MODO_TEXT, NIVEL_TEXT, STACK_LABEL, TIPO_LABEL } from "./labels";
import { RequestStatePill } from "./RequestState";
import { REQUESTS_HOME } from "./routes";
import { Timeline } from "./Timeline";
import { requestTimeline } from "./timeline";

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="btn btn-secondary">
      {children}
      <span className="visually-hidden"> (abre o GitHub em nova aba)</span>
      <ExternalLink size={14} aria-hidden />
    </a>
  );
}

const label = <T extends string>(table: Record<T, { label: string }>, value: string | null) =>
  value && value in table ? table[value as T].label : value;

function securityText(nivel: string | null, modo: string | null): string {
  return [label(NIVEL_TEXT, nivel), label(MODO_TEXT, modo)].filter(Boolean).join(" · ") || "—";
}

const stackName = (stack: string) =>
  stack in STACK_LABEL ? STACK_LABEL[stack as keyof typeof STACK_LABEL] : stack;

function SpecPanel({ request }: { request: RepoRequestDetail }) {
  const spec = request.spec;
  if (!spec) {
    return (
      <Panel title="O que foi pedido">
        <p className="muted">O spec não veio na issue; veja o pedido no GitHub.</p>
      </Panel>
    );
  }
  const tipo = spec.tipo === "monorepo" || spec.tipo === "single" ? TIPO_LABEL[spec.tipo] : "—";
  const rows: Array<[string, ReactNode]> = [
    ["Tipo", tipo],
    ["Produto", <code key="p">{spec.produto ?? "—"}</code>],
    ["Quem pediu", spec.pedidoPor ?? request.author ?? "—"],
    ["Segurança", securityText(spec.nivel, spec.modo)],
  ];
  return (
    <Panel title="O que foi pedido" hint={spec.descricao ?? undefined}>
      <dl className="review-list">
        {rows.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="spec-subtitle">Targets</h3>
      <ul className="plain spec-targets">
        {spec.alvos.map((alvo) => (
          <li key={alvo.id} className="row-inline">
            <code>{alvo.id}</code>
            <span className="muted">{stackName(alvo.stack)}</span>
            {alvo.banco && (
              <span className="row-inline subtle">
                <Database size={12} aria-hidden /> banco
              </span>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Um pedido: o andamento (linha do tempo), o que foi pedido e os links (issue e repositório). */
export async function RequestDetailView({ number }: { number: number }) {
  const source = await viewerSource();
  const [request, list, monorepos] = await Promise.all([
    source.getRepoRequest(number),
    source.listRepoRequests(),
    source.listMonorepos(),
  ]);
  if (!request) notFound();
  const repoLink = request.state === "pronto" ? newRepoUrl(list.owner, request.nome) : null;
  const inPortal = monorepos.find((m) => m.repo.split("/")[1] === request.nome);
  return (
    <div className="stack">
      <PageHeader
        title={<span className="mono">{request.nome ?? request.title}</span>}
        status={<RequestStatePill state={request.state} />}
        actions={
          <Link href={REQUESTS_HOME} className="btn btn-ghost">
            <ArrowLeft size={16} aria-hidden /> Pedidos
          </Link>
        }
      >
        Pedido #{request.number} de repositório novo.
      </PageHeader>
      <div className="row">
        {request.url && <External href={request.url}>Abrir a issue</External>}
        {repoLink && <External href={repoLink}>Abrir o repositório</External>}
        {inPortal && (
          <Link href={monorepoHref(inPortal.name)} className="btn btn-primary">
            <GitBranch size={16} aria-hidden /> Ver no portal
          </Link>
        )}
      </div>
      <div className="grid-2">
        <Panel title="Andamento">
          <Timeline milestones={requestTimeline(request, request.events)} now={Date.now()} />
        </Panel>
        <SpecPanel request={request} />
      </div>
    </div>
  );
}
