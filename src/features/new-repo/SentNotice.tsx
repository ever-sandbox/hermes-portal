import { CircleCheck, ExternalLink, FlaskConical } from "lucide-react";
import Link from "next/link";
import { AutoRefresh } from "@/features/promotion/AutoRefresh";
import { newRepoWorkflowUrl, type RepoRequest } from "@/lib/data/repo-requests";
import { requestHref, type SentQuery } from "./routes";
import { Timeline } from "./Timeline";
import { sentTimeline } from "./timeline";

function RunLink({ repo, runId }: { repo: string; runId: string | null }) {
  const href = runId
    ? `https://github.com/${repo}/actions/runs/${runId}`
    : newRepoWorkflowUrl(repo);
  return (
    <a href={href} target="_blank" rel="noreferrer" className="row-inline">
      {runId ? "Ver a execução no GitHub" : "Ver as execuções no GitHub"}
      <span className="visually-hidden"> (abre em nova aba)</span>
      <ExternalLink size={12} aria-hidden />
    </a>
  );
}

/**
 * Aviso depois do envio. Se a issue já existe, leva até ela; senão mostra o andamento e recarrega
 * a página sozinho (com JavaScript) até a issue aparecer.
 */
export function SentNotice({
  sent,
  found,
  repo,
}: {
  sent: SentQuery;
  found: RepoRequest | null;
  repo: string | null;
}) {
  if (found) {
    return (
      <div className="notice notice-info" role="status">
        <CircleCheck size={16} aria-hidden />
        <p>
          <strong>Pedido enviado: {sent.nome}.</strong> A issue de aceite já está aberta.{" "}
          <Link href={requestHref(found.number)}>Acompanhar o pedido #{found.number}</Link>
        </p>
      </div>
    );
  }
  return (
    <section className="panel sent-panel" aria-labelledby="enviado-titulo">
      <div className="panel-body stack-sm">
        <h2 id="enviado-titulo" className="row-inline">
          <CircleCheck size={18} aria-hidden /> Pedido enviado:{" "}
          <span className="mono">{sent.nome}</span>
        </h2>
        {sent.simulated ? (
          <p className="row-inline subtle">
            <FlaskConical size={14} aria-hidden /> Exemplo (fixtures): nada foi disparado de
            verdade.
          </p>
        ) : (
          <>
            <p className="muted">
              Em menos de um minuto a issue de aceite aparece aqui; esta página se atualiza sozinha.
            </p>
            {repo && (
              <p>
                <RunLink repo={repo} runId={sent.runId} />
              </p>
            )}
            <AutoRefresh />
          </>
        )}
        <Timeline milestones={sentTimeline(new Date().toISOString())} now={Date.now()} />
      </div>
    </section>
  );
}
