import { describe, expect, it } from "vitest";
import { dependenciesOf, layoutPlan, ROOT_ID, TREE, worstTone } from "@/features/tree/layout";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");

async function report(monorepo: string, id: string) {
  const run = await source.getRun(monorepo, id);
  if (!run) throw new Error(`fixture ${monorepo}/${id} ausente`);
  return run.report;
}

describe("árvore do plano", () => {
  it("colunas: execução, uma por wave e fora do plano", async () => {
    const layout = layoutPlan(await report("loja-web", "9001"));
    expect(layout.columns.map((c) => c.label)).toEqual([
      "Execução",
      "Etapa 1",
      "Etapa 2",
      "Fora do plano",
    ]);
    const byId = new Map(layout.nodes.map((n) => [n.id, n]));
    expect(byId.get("moeda")?.column).toBe(1);
    expect(byId.get("checkout-api")?.column).toBe(2);
    expect(byId.get("skip::admin")?.kind).toBe("skipped");
    expect(byId.get("checkout-api")?.tone).toBe("bad");
    expect(byId.get("vitrine")?.cache).toBe("reused");
  });

  it("arestas de dependência vêm de 'depende de X'; wave 1 liga na raiz", async () => {
    const layout = layoutPlan(await report("loja-web", "9001"));
    const edges = layout.edges
      .filter((e) => e.kind !== "gate")
      .map((e) => `${e.from}->${e.to}:${e.kind}`);
    expect(edges).toEqual(
      expect.arrayContaining([
        `${ROOT_ID}->moeda:root`,
        "moeda->checkout-api:dependency",
        "moeda->vitrine:dependency",
      ]),
    );
  });

  it("sem dependência declarada, segue a ordem das waves", async () => {
    const layout = layoutPlan(await report("loja", "46107793847"));
    const kinds = layout.edges.filter((e) => e.to === "apps-api" || e.to === "libs-core-tests");
    expect(kinds.every((e) => e.kind === "dependency" && e.from === "libs-core")).toBe(true);
    const base = structuredClone(await report("loja", "46107793847"));
    for (const target of base.plan.targets) target.reasons = ["arquivo alterado"];
    const order = layoutPlan(base).edges.filter((e) => e.to === "apps-api");
    expect(order.map((e) => e.kind)).toEqual(["order", "order", "order"]);
  });

  it("gates ficam pendurados abaixo do dono, sem sobrepor nós da mesma coluna", async () => {
    const layout = layoutPlan(await report("loja-web", "9001"));
    const gates = layout.nodes.filter((n) => n.kind === "gate" && n.owner === "checkout-api");
    const owner = layout.nodes.find((n) => n.id === "checkout-api")!;
    expect(gates.length).toBe(2);
    expect(gates[0]!.y).toBeGreaterThan(owner.y + TREE.nodeHeight - 1);
    const column = layout.nodes.filter((n) => n.column === 2).sort((a, b) => a.y - b.y);
    for (let i = 1; i < column.length; i += 1) {
      expect(column[i]!.y).toBeGreaterThanOrEqual(column[i - 1]!.y + column[i - 1]!.height);
    }
    expect(layout.width).toBeGreaterThan(owner.x + owner.width);
    expect(layout.height).toBeGreaterThan(Math.max(...layout.nodes.map((n) => n.y + n.height)) - 1);
  });

  it("dependências e pior status", () => {
    expect(
      dependenciesOf({
        id: "a",
        path: "a",
        stack: "node",
        selected: true,
        reasons: ["depende de b (alterada)", "x"],
      }),
    ).toEqual(["b"]);
    expect(worstTone([])).toBe("neutral");
    expect(
      worstTone([
        { gate: "sast", enforcement: "block", status: "skipped:not-applicable" },
        { gate: "test", enforcement: "block", status: "passed" },
      ]),
    ).toBe("ok");
  });
});
