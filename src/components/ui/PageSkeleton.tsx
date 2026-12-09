import { Skeleton } from "./Skeleton";

/** Esqueleto com a mesma estrutura das páginas (cabeçalho, cartões, conteúdo): sem salto. */
export function PageSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="visually-hidden">Carregando…</span>
      <div className="loading-bar" aria-hidden />
      <div className="page-header">
        <div className="page-heading">
          <Skeleton width={240} height={30} />
          <Skeleton width={360} height={16} />
        </div>
      </div>
      <div className="stat-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card stat">
            <Skeleton width={96} height={12} />
            <Skeleton width={140} height={22} />
            <Skeleton width="70%" height={12} />
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-header">
          <Skeleton width={180} height={18} />
        </div>
        <div className="panel-body stack">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={44} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Esqueleto de um painel (título e linhas), para a parte da página que ainda está carregando. */
export function PanelSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="panel" role="status" aria-live="polite" aria-busy="true">
      <span className="visually-hidden">Carregando…</span>
      <div className="panel-header">
        <Skeleton width={180} height={18} />
      </div>
      <div className="panel-body stack">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} height={44} />
        ))}
      </div>
    </div>
  );
}
