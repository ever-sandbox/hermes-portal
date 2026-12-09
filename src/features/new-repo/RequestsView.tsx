import { Inbox, Plus } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Time } from "@/components/ui/Time";
import { viewerSource } from "@/lib/data";
import { TIPO_LABEL } from "./labels";
import { RequestStatePill } from "./RequestState";
import { requestHref, type SentQuery } from "./routes";
import { SentNotice } from "./SentNotice";
import { WIZARD_PATH } from "./wizard";

const ERROR_TEXT: Record<string, string> = {
  "sem-leitura":
    "Você não lê o repositório da org, onde os pedidos moram. Peça leitura ao time da plataforma.",
  falha: "Não deu para ler os pedidos agora. Tente de novo em instantes.",
};

const tipoLabel = (tipo: string | null | undefined) =>
  tipo === "monorepo" || tipo === "single" ? TIPO_LABEL[tipo] : "—";

/** Pedidos de repositório novo (issues do repositório da org), do mais novo ao mais antigo. */
export async function RequestsView({ sent }: { sent: SentQuery | null }) {
  const data = await (await viewerSource()).listRepoRequests();
  const now = Date.now();
  const found = sent
    ? (data.requests.find((r) => r.nome === sent.nome && r.state !== "recusado") ?? null)
    : null;
  return (
    <div className="stack">
      <PageHeader
        title="Pedidos de repositório"
        actions={
          <>
            <ButtonLink href={WIZARD_PATH.single}>Criar single repo</ButtonLink>
            <ButtonLink href={WIZARD_PATH.monorepo} variant="primary">
              <Plus size={16} aria-hidden /> Criar monorepo
            </ButtonLink>
          </>
        }
      >
        Cada pedido vira uma issue no repositório da org; um admin da plataforma aceita e o Hermes
        cria o repositório.
      </PageHeader>
      {sent && <SentNotice sent={sent} found={found} repo={data.repo} />}
      <section className="panel" aria-labelledby="pedidos-titulo">
        <header className="panel-header">
          <h2 className="panel-title" id="pedidos-titulo">
            Pedidos
          </h2>
        </header>
        {data.requests.length === 0 ? (
          <EmptyState icon={Inbox} title="Nenhum pedido ainda">
            {data.error
              ? (ERROR_TEXT[data.error] ?? data.error)
              : "Comece por Criar monorepo ou Criar single repo."}
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Repositório</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Quem pediu</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Aberto</th>
                </tr>
              </thead>
              <tbody>
                {data.requests.map((r) => (
                  <tr key={r.number}>
                    <th scope="row">
                      <Link href={requestHref(r.number)} className="mono">
                        {r.nome ?? r.title}
                      </Link>{" "}
                      <span className="subtle num">#{r.number}</span>
                    </th>
                    <td>{tipoLabel(r.spec?.tipo)}</td>
                    <td>{r.spec?.pedidoPor ?? r.author ?? "—"}</td>
                    <td>
                      <RequestStatePill state={r.state} />
                    </td>
                    <td>
                      <Time iso={r.createdAt} now={now} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
