import Link from "next/link";
import type { ReactNode } from "react";
import { REQUESTS_HOME } from "@/features/new-repo/routes";
import { docsLink } from "@/lib/rules";

const NEW_MONOREPO = "/novo/monorepo";
const NEW_SINGLE = "/novo/single";

function Doc({ path, children }: { path: string; children: ReactNode }) {
  const href = docsLink(path);
  if (!href) return null;
  return (
    <>
      {" "}
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    </>
  );
}

/** Os passos da faixa "Primeira vez aqui?", cada um com o guia da documentação (se houver). */
export function FirstSteps() {
  return (
    <ol className="first-steps">
      <li>
        <strong>Ainda não tem repositório?</strong>{" "}
        <Link href={NEW_MONOREPO}>Crie um monorepo</Link> ou{" "}
        <Link href={NEW_SINGLE}>um single repo</Link>; o pedido fica em{" "}
        <Link href={REQUESTS_HOME}>Meus pedidos</Link>.
        <Doc path="guias/adotar-repositorio/">Ou adote um que já existe.</Doc>
      </li>
      <li>
        <strong>Ache seu repositório.</strong> Logo abaixo, já filtramos pelos seus times.
        <Doc path="guias/ler-portal/">Como ler o portal.</Doc>
      </li>
      <li>
        <strong>Abra um PR e veja o Hermes CI.</strong> Ele diz se o PR pode entrar e, se não puder,
        o que corrigir.
        <Doc path="comece-aqui/primeiro-dia/">Seu primeiro dia.</Doc>
      </li>
      <li>
        <strong>Entenda o caminho até produção.</strong> Depois do merge, a versão passa pelos
        ambientes sempre por PR.
        <Doc path="comece-aqui/o-ciclo/">O ciclo completo.</Doc>
      </li>
    </ol>
  );
}
