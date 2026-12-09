import { ArrowLeft, CircleX, KeyRound, LogIn, ShieldCheck, UserCheck } from "lucide-react";
import type { ReactNode } from "react";
import { CSRF_FIELD } from "@/lib/auth/csrf";
import type { NewRepoCapability } from "@/lib/data/new-repo";
import { NEW_REPO_ERROR_MESSAGE, type NewRepoErrorCode } from "@/lib/data/new-repo-result";
import { SubmitButton } from "@/features/promotion/SubmitButton";
import { requestNewRepoAction } from "../actions";
import { encodeDraft } from "../draft";
import { FileTree } from "../FileTree";
import {
  FILA_TEXT,
  LOCKED_SHORT,
  MODO_TEXT,
  NIVEL_TEXT,
  TIPO_LABEL,
  VISIBILIDADE_TEXT,
} from "../labels";
import { toSpec, type Draft } from "../spec";
import { previewTree } from "../tree";
import { ReviewTargets } from "./ReviewTargets";

function Summary({ draft, login }: { draft: Draft; login: string }) {
  const spec = toSpec(draft, login);
  const rows: Array<[string, ReactNode]> = [
    ["Tipo", TIPO_LABEL[spec.tipo]],
    ["Visibilidade", VISIBILIDADE_TEXT[spec.visibilidade].label],
    ["Descrição", spec.descricao || <span className="subtle">sem descrição</span>],
    ["Time dono", <code key="s">{spec.times.squad}</code>],
    ["Lead", <code key="l">{spec.times.lead}</code>],
    ["Release manager", <code key="r">{spec.times.release_manager}</code>],
    [
      "Segurança",
      `${NIVEL_TEXT[spec.seguranca.nivel].label} · ${MODO_TEXT[spec.seguranca.modo].label}`,
    ],
    ["Merge queue", FILA_TEXT[draft.fila].label],
    ["Proteções", `Travadas: ${LOCKED_SHORT}.`],
  ];
  return (
    <dl className="review-list">
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const NEXT_STEPS = [
  "O Hermes confere o pedido e abre uma issue de aceite no repositório da org.",
  "Um admin da plataforma aceita (comenta /aprovar). Quem pediu não aprova o próprio pedido.",
  "O Hermes cria o repositório com o primeiro commit e liga as proteções.",
  "Pronto: o repositório aparece no portal e o primeiro PR já roda o Hermes CI.",
];

function Blocker({ capability }: { capability: NewRepoCapability }) {
  if (capability.mode === "link") {
    return (
      <div className="notice notice-warn" role="status">
        <LogIn size={16} aria-hidden />
        <p>Sem login com GitHub configurado, o pedido não sai daqui. Peça ao time da plataforma.</p>
      </div>
    );
  }
  if (capability.mode === "service-token") {
    return (
      <div className="notice notice-warn" role="status">
        <KeyRound size={16} aria-hidden />
        <p>Desenvolvimento: o pedido sai com o token de serviço, não em seu nome.</p>
      </div>
    );
  }
  return null;
}

/** Passo 5: o que vai ser pedido, a prévia dos arquivos, quem aprova e o botão do pedido. */
export function StepReview({
  draft,
  capability,
  approvers,
  error,
  wizardForm,
}: {
  draft: Draft;
  capability: NewRepoCapability;
  approvers: string;
  error: NewRepoErrorCode | null;
  /** Formulário GET do wizard: "Voltar" o envia (fica aqui, ao lado de "Pedir criação"). */
  wizardForm: string;
}) {
  const who =
    capability.login ?? (capability.mode === "service-token" ? "token de serviço" : "você");
  const spec = toSpec(draft, who);
  return (
    <div className="stack">
      <div className="review-grid">
        <section className="review-card" aria-labelledby="resumo-titulo">
          <h3 id="resumo-titulo">Resumo</h3>
          <p className="review-name mono">{spec.nome}</p>
          <Summary draft={draft} login={who} />
        </section>
        <section className="review-card" aria-labelledby="arquivos-titulo">
          <h3 id="arquivos-titulo">Arquivos principais</h3>
          <p className="subtle">Prévia aproximada; a lista exata vem na issue do pedido.</p>
          <FileTree root={previewTree(spec)} />
        </section>
      </div>
      <ReviewTargets spec={spec} />
      <section className="review-card" aria-labelledby="depois-titulo">
        <h3 id="depois-titulo" className="row-inline">
          <UserCheck size={16} aria-hidden /> Quem aprova e o que acontece depois
        </h3>
        <p>
          Nada é criado até <strong>um admin da plataforma</strong> aceitar ({approvers}).
        </p>
        <ol className="next-steps">
          {NEXT_STEPS.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
      </section>
      <form action={requestNewRepoAction} className="review-submit" id="pedir">
        <input type="hidden" name={CSRF_FIELD} value={capability.csrf} />
        <input type="hidden" name="tipo" value={draft.tipo} />
        <input type="hidden" name="spec" value={encodeDraft(draft)} />
        {error && (
          <div className="notice notice-bad" role="alert">
            <CircleX size={16} aria-hidden />
            <p>
              <strong>O pedido não foi enviado.</strong> {NEW_REPO_ERROR_MESSAGE[error]}
            </p>
          </div>
        )}
        <Blocker capability={capability} />
        <div className="row-between">
          <p className="subtle row-inline">
            <ShieldCheck size={14} aria-hidden />
            Pedido em nome de <strong>{who}</strong>
            {capability.simulated ? " (exemplo: nada sai do portal)" : ""}.
          </p>
          <div className="row">
            <button
              type="submit"
              form={wizardForm}
              name="ir"
              value="voltar"
              className="btn btn-secondary"
            >
              <ArrowLeft size={16} aria-hidden /> Voltar
            </button>
            {capability.mode !== "link" && <SubmitButton>Pedir criação</SubmitButton>}
          </div>
        </div>
      </form>
    </div>
  );
}
