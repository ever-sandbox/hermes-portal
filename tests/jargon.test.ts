import { describe, expect, it } from "vitest";
import { findJargon, visibleTexts } from "../scripts/lib/jargon";

const ui = (text: string) => findJargon([{ path: "src/features/x/X.tsx", text }]);

describe("jargão interno na interface (guard:literals)", () => {
  it("acha jargão em texto de JSX e em frases", () => {
    expect(ui(`<p>Nenhuma wave executada</p>`).map((h) => h.term)).toEqual(["wave"]);
    expect(ui(`<Panel hint="O que o hermes promote fez" />`).map((h) => h.term)).toEqual([
      "hermes promote",
    ]);
    expect(ui("const t = `modo_dev do hermes.yml expirou em ${d}`;").map((h) => h.term)).toEqual([
      "modo_dev",
    ]);
  });

  it("ignora código: identificadores, classes, comentários, <code> e nomes entre crases", () => {
    expect(
      ui(`// waves do plano
const waves = report.plan.waves; /* overlay */
<ol className="waves">{timeline.waves.map((wave) => <li key={wave.index}>x</li>)}</ol>
<p>Declare <code>promove_de</code> no hermes.yml.</p>
const why = "Ajuste \`modo_dev.expira\` num PR.";
const t = \`Arquivo: \${env.overlay}\`;`),
    ).toEqual([]);
  });

  it("só olha arquivos de interface", () => {
    expect(findJargon([{ path: "src/lib/data/x.ts", text: `"ler overlays e PRs"` }])).toEqual([]);
    expect(findJargon([{ path: "tests/x.test.ts", text: `"Wave 1 e 2"` }])).toEqual([]);
  });

  it("extrai o texto que o dev lê", () => {
    expect(visibleTexts(`<p>Olá {nome}, tudo bem?</p>`)).toContain(", tudo bem?");
  });
});
