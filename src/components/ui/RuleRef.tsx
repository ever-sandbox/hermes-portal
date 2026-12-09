import { ruleTitle, ruleUrl } from "@/lib/rules";

/**
 * ID de regra com o nome curto ao lado (`TBD001 · branch longa`) e, com a documentação
 * configurada, link para a regra no catálogo.
 */
export function RuleRef({ id, className }: { id: string; className?: string }) {
  const title = ruleTitle(id);
  const href = ruleUrl(id);
  const body = (
    <>
      <code>{id}</code>
      {title && <span className="rule-ref-title"> · {title}</span>}
    </>
  );
  const classes = ["rule-ref", className].filter(Boolean).join(" ");
  if (!href) return <span className={classes}>{body}</span>;
  return (
    <a
      className={classes}
      href={href}
      target="_blank"
      rel="noreferrer"
      title={`O que é ${id} e como resolver (documentação)`}
    >
      {body}
    </a>
  );
}
