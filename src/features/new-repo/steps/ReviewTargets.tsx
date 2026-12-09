import { Database } from "lucide-react";
import { STACK_LABEL } from "../labels";
import { alvoId, alvoPath, type NewRepoSpec } from "../spec";

/** Tabela dos targets do pedido: ID, pasta, stack, banco e porta. */
export function ReviewTargets({ spec }: { spec: NewRepoSpec }) {
  return (
    <section className="review-card" aria-labelledby="alvos-titulo">
      <h3 id="alvos-titulo">
        {spec.tipo === "single" ? "Target" : `Targets (${spec.alvos.length})`}
      </h3>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Pasta</th>
              <th scope="col">Stack</th>
              <th scope="col">Banco</th>
              <th scope="col" className="num">
                Porta
              </th>
            </tr>
          </thead>
          <tbody>
            {spec.alvos.map((alvo) => {
              const draftLike = { ...alvo, bc: alvo.bc ?? "" };
              const id = alvoId(spec.tipo, draftLike);
              return (
                <tr key={id}>
                  <th scope="row" className="mono">
                    {id}
                  </th>
                  <td className="mono">
                    {spec.tipo === "single"
                      ? "raiz do repositório"
                      : alvoPath(spec.tipo, draftLike)}
                  </td>
                  <td>{STACK_LABEL[alvo.stack]}</td>
                  <td>
                    {alvo.banco ? (
                      <span className="row-inline">
                        <Database size={14} aria-hidden /> Liquibase
                      </span>
                    ) : (
                      <span className="subtle">sem banco</span>
                    )}
                  </td>
                  <td className="num">{alvo.porta}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
