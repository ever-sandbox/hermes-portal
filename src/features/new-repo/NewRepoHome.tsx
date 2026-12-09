import { ArrowRight, Boxes, Box, Inbox } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { viewerSource } from "@/lib/data";
import { plural } from "@/lib/format";
import { REQUESTS_HOME } from "./routes";
import { WIZARD_PATH } from "./wizard";

const CHOICES = [
  {
    href: WIZARD_PATH.monorepo,
    icon: Boxes,
    title: "Criar monorepo",
    text: "Vários targets (APIs, frontends, workers) de um produto num repositório só, cada um com a sua stack e o seu banco.",
    points: ["Até 20 targets", "Bounded contexts", ".NET, Java e Angular"],
  },
  {
    href: WIZARD_PATH.single,
    icon: Box,
    title: "Criar single repo",
    text: "Um app só, na raiz do repositório. Para serviços pequenos e independentes.",
    points: ["Um target (root)", "Escolha a stack", "Banco opcional"],
  },
] as const;

/** Entrada da área: escolher o tipo de repositório e ver os pedidos já feitos. */
export async function NewRepoHome() {
  const requests = (await (await viewerSource()).listRepoRequests()).requests;
  const open = requests.filter((r) => r.state === "aguardando" || r.state === "criando").length;
  return (
    <div className="stack">
      <PageHeader title="Novo repositório">
        Pronto para o Hermes e seguro desde o primeiro commit: CI, ambientes, CODEOWNERS, proteções
        e instruções para agentes de IA. Qualquer membro pede; um admin da plataforma aceita.
      </PageHeader>
      <div className="choice-cards">
        {CHOICES.map((c) => (
          <Link key={c.href} href={c.href} className="choice-card">
            <span className="choice-card-icon" aria-hidden>
              <c.icon size={22} />
            </span>
            <span className="choice-card-title">
              {c.title} <ArrowRight size={16} aria-hidden />
            </span>
            <span className="muted">{c.text}</span>
            <span className="choice-card-points">
              {c.points.map((p) => (
                <span key={p} className="tag">
                  {p}
                </span>
              ))}
            </span>
          </Link>
        ))}
      </div>
      <p className="row-inline">
        <Inbox size={16} aria-hidden />
        <Link href={REQUESTS_HOME}>Ver os pedidos</Link>
        <span className="subtle">
          {open > 0 ? `${plural(open, "em andamento", "em andamento")}` : "nenhum em andamento"}
        </span>
      </p>
    </div>
  );
}
