import { describe, expect, it } from "vitest";
import { activeSection, crumbsFor } from "@/components/shell/nav";
import {
  firstParentChain,
  mainRedRule,
  mainRedText,
  walkMain,
  type CiStatus,
  type MainCommit,
} from "@/lib/data/main-state";
import { parsePromotionTitle } from "@/lib/data/parse-delivery";
import {
  parseTitleStep,
  parseTrail,
  pickTrail,
  trailWaitsFor,
  waitingStage,
} from "@/lib/data/trail";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const sha = (n: number) => String(n).padStart(40, "0");

function chain(n: number): MainCommit[] {
  return Array.from({ length: n }, (_, i) => ({
    sha: sha(i),
    subject: `feat: c${i} (#${i})`,
    parents: [sha(i + 1)],
  }));
}

function statuses(states: Array<string | null>) {
  const calls: string[] = [];
  const statusOf = async (commit: string): Promise<CiStatus> => {
    calls.push(commit);
    const i = Number(commit);
    return { state: states[i] ?? null, at: `2026-12-08T10:0${i}:00Z` };
  };
  return { calls, statusOf };
}

describe("main vermelha (mesma regra do engine)", () => {
  it("verde na ponta: para no primeiro decidido", async () => {
    const { calls, statusOf } = statuses(["pending", "success", "failure"]);
    expect(await walkMain(chain(10), statusOf)).toEqual({ red: false });
    expect(calls).toHaveLength(2);
  });

  it("vermelha: o culpado é o vermelho mais antigo da sequência atual", async () => {
    const { calls, statusOf } = statuses(["pending", "failure", null, "error", "success", "x"]);
    expect(await walkMain(chain(10), statusOf)).toEqual({
      red: true,
      since: sha(3),
      culprit: "feat: c3 (#3)",
      at: "2026-12-08T10:03:00Z",
    });
    expect(calls).toHaveLength(5);
  });

  it("nada decidido: não se sabe", async () => {
    expect(await walkMain(chain(3), statuses([]).statusOf)).toBeNull();
  });

  it("primeiro pai, no máximo 10 commits", () => {
    const merge = { sha: "m", subject: "merge", parents: ["a", "x"] };
    const commits = [
      merge,
      { sha: "x", subject: "lado", parents: ["a"] },
      { sha: "a", subject: "a", parents: [] },
    ];
    expect(firstParentChain(commits).map((c) => c.sha)).toEqual(["m", "a"]);
    expect(firstParentChain(chain(30))).toHaveLength(10);
  });

  it("textos da faixa", () => {
    const red = { red: true as const, since: "abc1234ffff", culprit: "feat: x (#12)", at: null };
    expect(mainRedText(red)).toEqual({
      sha7: "abc1234",
      culprit: "feat: x (#12)",
      fix: "git revert abc1234",
    });
    expect(mainRedRule("block")).toMatch(/só entram PRs fix\/revert/);
    expect(mainRedRule("warn")).toMatch(/só avisa/);
    expect(mainRedRule(null)).toMatch(/barrado/);
  });
});

const COMMENT = `<!-- hermes:caminho -->
<h3>Hermes · Caminho até produção</h3>
<sub><b>Acme</b> · PR #201 · commit 88dfdcf</sub>

**código ✅ → dev ✅ → homolog ⏳ → candidata ○ → prod ○**

| Target | Versão |
|---|---|
| \`root\` | 0.3.1 |
| \`web\` | — |

**Próximo passo:** aprovação de produção no PR #203: @ana, @acme/plataforma.

---
<sub>Hermes v0.40.0 · atualizado pelo Hermes a cada etapa da entrega</sub>
`;

describe("caminho até produção (comentário do Hermes)", () => {
  it("lê etapas, próximo passo e versões", () => {
    const trail = parseTrail(COMMENT);
    expect(trail?.stages.map((s) => `${s.label}:${s.mark}`)).toEqual([
      "código:done",
      "dev:done",
      "homolog:waiting",
      "candidata:todo",
      "prod:todo",
    ]);
    expect(trail?.next).toBe("aprovação de produção no PR #203: @ana, @acme/plataforma");
    expect(trail?.versions).toEqual([
      { target: "root", version: "0.3.1" },
      { target: "web", version: null },
    ]);
    expect(trail?.commit).toBe("88dfdcf");
    expect(trail && waitingStage(trail)?.label).toBe("homolog");
  });

  it("chegou a produção; sem marcador ou sem caminho não é o comentário", () => {
    const arrived = COMMENT.replace(/⏳|○/g, "✅").replace(
      /\*\*Próximo passo:.*\n/,
      "**Chegou a produção.** ✅\n",
    );
    expect(parseTrail(arrived)).toMatchObject({ arrived: true, next: null });
    // Engine a partir da v0.43.2 escreve com crase (ENG-P2-01); as duas formas valem.
    const withCrase = arrived.replace("Chegou a produção", "Chegou à produção");
    expect(parseTrail(withCrase)).toMatchObject({ arrived: true, next: null });
    expect(parseTrail(COMMENT.replace("<!-- hermes:caminho -->", ""))).toBeNull();
    expect(parseTrail("<!-- hermes:caminho -->\n**sem etapas**")).toBeNull();
  });

  it("só confia em bot ou gente da org; o mais recente vence", () => {
    const base = { body: COMMENT, html_url: "u1", updated_at: "2026-12-08T10:00:00Z" };
    const fake = {
      ...base,
      author_association: "NONE",
      body: COMMENT.replace("homolog ⏳", "homolog ✅"),
    };
    const older = {
      ...base,
      author_association: "MEMBER",
      updated_at: "2026-12-01T00:00:00Z",
      html_url: "u0",
    };
    expect(pickTrail([fake])).toBeNull();
    expect(pickTrail([{ ...base, user: { type: "Bot" } }, older])?.url).toBe("u1");
    expect(pickTrail([{ body: "oi", author_association: "OWNER" }])).toBeNull();
  });

  it("espera quem está no portal: menção ou escrita", () => {
    const trail = { next: "aprovação de produção no PR #203: @ana, @acme/plataforma" };
    expect(trailWaitsFor(trail, { login: "Ana", canWrite: false })).toBe(true);
    expect(trailWaitsFor(trail, { login: "an", canWrite: true })).toBe(false);
    expect(trailWaitsFor(trail, { login: "acme", canWrite: false })).toBe(false);
    const merge = { next: "merge manual do PR #3 (qualquer pessoa com acesso de escrita)" };
    expect(trailWaitsFor(merge, { login: "bia", canWrite: true })).toBe(true);
    expect(trailWaitsFor(merge, null)).toBe(false);
  });
});

describe("títulos com etapa (engine v0.40.0)", () => {
  const title = "hermes: promover homolog (159d34e) · etapa 3/5 · root 0.3.0 → 0.3.1";

  it("o começo continua igual: o sufixo não muda o que o portal entende", () => {
    expect(parsePromotionTitle(title)).toEqual(
      parsePromotionTitle("hermes: promover homolog (159d34e)"),
    );
    expect(
      parsePromotionTitle("hermes: candidata 2 para prod (abc1234) · etapa 4/5"),
    ).toMatchObject({
      kind: "candidate",
      candidate: 2,
      environment: "prod",
    });
  });

  it("etapa e o que muda", () => {
    expect(parseTitleStep(title)).toEqual({ step: 3, total: 5, moves: "root 0.3.0 → 0.3.1" });
    expect(parseTitleStep("hermes: promover dev (88dfdcf) · etapa 2/5")).toEqual({
      step: 2,
      total: 5,
      moves: null,
    });
    expect(parseTitleStep("hermes: promover dev (88dfdcf)")).toBeNull();
  });
});

describe("fonte de exemplos e navegação", () => {
  const source = new FixtureSource("fixtures");

  it("main vermelha e caminho do PR", async () => {
    expect(await source.getMainHealth("loja-web")).toMatchObject({ red: true });
    expect(await source.getMainHealth("estoque")).toBeNull();
    expect((await source.getTrail("loja-web", 42))?.stages).toHaveLength(5);
    expect(await source.getTrail("loja-web", 1)).toBeNull();
  });

  it("/metricas na barra lateral e nas migalhas", () => {
    expect(activeSection("/metricas")).toBe("metricas");
    expect(activeSection("/metricas/loja")).toBe("metricas");
    expect(crumbsFor("/metricas/loja")).toEqual([
      { label: "Métricas", href: "/metricas" },
      { label: "loja", href: "/metricas/loja" },
    ]);
  });
});
