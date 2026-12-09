import { describe, expect, it } from "vitest";
import { validateNewRepoSpec } from "@/lib/contracts/validate-novo";
import { applyFields, decodeDraft, encodeDraft } from "@/features/new-repo/draft";
import {
  alvoId,
  alvoPath,
  defaultDraft,
  repoName,
  suggestedTeams,
  toSpec,
  type Draft,
} from "@/features/new-repo/spec";
import { previewFiles, previewTree } from "@/features/new-repo/tree";
import { firstInvalidStep, validateStep } from "@/features/new-repo/validate";
import { navigate, stepHref } from "@/features/new-repo/wizard";

/** Monorepo completo e válido: API .NET com banco, web Angular e worker Java num contexto. */
function filled(): Draft {
  return {
    ...defaultDraft("monorepo"),
    bu: "fin",
    vertical: "pagamentos",
    produto: "carteira",
    descricao: "Carteira digital.",
    alvos: [
      { categoria: "backend", bc: "", nome: "api", stack: "dotnet", banco: true, porta: "8080" },
      { categoria: "frontend", bc: "", nome: "web", stack: "angular", banco: false, porta: "8081" },
      {
        categoria: "services",
        bc: "cobranca",
        nome: "worker",
        stack: "java",
        banco: true,
        porta: "8082",
      },
    ],
  };
}

const location = (outcome: ReturnType<typeof navigate>) =>
  outcome.kind === "redirect" ? new URL(outcome.href, "http://x") : null;

describe("spec do pedido", () => {
  it("compõe o nome, os times sugeridos, IDs e pastas", () => {
    const draft = filled();
    expect(repoName(draft)).toBe("fin-pagamentos-carteira");
    expect(suggestedTeams("carteira")).toEqual({
      squad: "squad-carteira",
      lead: "squad-carteira-lead",
      release_manager: "squad-carteira-release-manager",
    });
    const worker = draft.alvos[2]!;
    expect(alvoId("monorepo", worker)).toBe("cobranca-worker");
    expect(alvoPath("monorepo", worker)).toBe("apps/services/cobranca/worker");
    expect(alvoId("single", worker)).toBe("root");
    expect(alvoPath("single", worker)).toBe(".");
  });

  it("merge queue: padrão da org não vai no spec; ligada/desligada vão e passam no schema", () => {
    expect(toSpec(filled(), "ana")).not.toHaveProperty("fila_de_merge");
    const off = toSpec({ ...filled(), fila: "desligada" }, "ana");
    expect(off.fila_de_merge).toBe(false);
    expect(validateNewRepoSpec(off).ok).toBe(true);
    expect(toSpec({ ...filled(), fila: "ligada" }, "ana").fila_de_merge).toBe(true);
    expect(applyFields(filled(), 4, { fila: "desligada" }).fila).toBe("desligada");
    expect(applyFields(filled(), 4, { fila: "outra" }).fila).toBe("org");
    expect(decodeDraft(encodeDraft({ ...filled(), fila: "ligada" }), "monorepo").fila).toBe(
      "ligada",
    );
  });

  it("vira um spec que passa no schema (pedido_por vem de fora)", () => {
    const spec = toSpec(filled(), "ana");
    expect(spec).toMatchObject({
      version: 1,
      nome: "fin-pagamentos-carteira",
      pedido_por: "ana",
      times: { squad: "squad-carteira" },
      seguranca: { nivel: "bronze", modo: "warn" },
    });
    expect(spec.alvos[2]).toEqual({
      categoria: "services",
      nome: "worker",
      bc: "cobranca",
      stack: "java",
      banco: true,
      porta: 8082,
    });
    expect(validateNewRepoSpec(spec)).toEqual({ ok: true });
  });

  it("single repo: um target root, categoria pela stack", () => {
    const draft: Draft = {
      ...defaultDraft("single"),
      bu: "fin",
      vertical: "pagamentos",
      produto: "recibos",
      alvos: [
        { categoria: "backend", bc: "x", nome: "y", stack: "angular", banco: true, porta: "4200" },
      ],
    };
    const spec = toSpec(draft, "bia");
    expect(spec.alvos).toEqual([
      {
        categoria: "frontend",
        nome: "root",
        bc: null,
        stack: "angular",
        banco: false,
        porta: 4200,
      },
    ]);
    expect(validateNewRepoSpec(spec)).toEqual({ ok: true });
  });

  it("o schema recusa Angular com banco, single com dois targets e campo a mais", () => {
    const spec = toSpec(filled(), "ana");
    const angularDb = { ...spec, alvos: [{ ...spec.alvos[1]!, banco: true }] };
    expect(validateNewRepoSpec(angularDb).ok).toBe(false);
    const single = { ...spec, tipo: "single", alvos: spec.alvos.slice(0, 2) };
    expect(validateNewRepoSpec(single).ok).toBe(false);
    expect(validateNewRepoSpec({ ...spec, extra: 1 }).ok).toBe(false);
    expect(validateNewRepoSpec({ ...spec, nome: "Fin_X" }).ok).toBe(false);
    const wood = { ...spec, seguranca: { nivel: "wood", modo: "warn" } };
    expect(validateNewRepoSpec(wood).ok).toBe(false);
  });

  it("recusa as regras entre campos do engine que o schema não expressa", () => {
    const spec = toSpec(filled(), "ana");
    const twice = { ...spec, alvos: [spec.alvos[0]!, spec.alvos[0]!] };
    expect(validateNewRepoSpec(twice)).toEqual({
      ok: false,
      errors: ["/alvos IDs de target repetidos: api"],
    });
    const clash = { ...spec.alvos[2]!, categoria: "backend" as const, bc: "api" };
    expect(validateNewRepoSpec({ ...spec, alvos: [spec.alvos[0]!, clash] }).ok).toBe(false);
  });

  it("aceita o pedido mínimo do engine: times, segurança e campos do target têm padrão", () => {
    const minimal = {
      version: 1,
      tipo: "single",
      nome: "fin-carteira",
      produto: "carteira",
      alvos: [{ stack: "java" }],
      pedido_por: "ana",
    };
    expect(validateNewRepoSpec(minimal)).toEqual({ ok: true });
  });
});

describe("validação por passo", () => {
  it("passo 1: partes kebab-case e nome de 3 a 63 caracteres", () => {
    const draft = { ...defaultDraft("monorepo"), bu: "Fin", vertical: "", produto: "x".repeat(41) };
    const errors = validateStep(draft, 1);
    expect(Object.keys(errors).sort()).toEqual(["bu", "produto", "vertical"]);
    const long = { ...filled(), bu: "a".repeat(30), vertical: "b".repeat(30) };
    expect(validateStep(long, 1).produto).toMatch(/de 3 a 63/);
    expect(validateStep({ ...filled(), descricao: "x".repeat(201) }, 1).descricao).toBeDefined();
  });

  it("passo 3: IDs repetidos, Angular com banco e porta fora da faixa", () => {
    const draft = filled();
    draft.alvos[1] = { ...draft.alvos[1]!, nome: "api", banco: true, porta: "80" };
    const errors = validateStep(draft, 3);
    expect(errors.a1_nome).toMatch(/ID api já é do target 1/);
    expect(errors.a1_banco).toMatch(/Angular não tem banco/);
    expect(errors.a1_porta).toMatch(/1024/);
    expect(firstInvalidStep(draft)).toBe(3);
    expect(firstInvalidStep(filled())).toBeNull();
  });

  it("passo 3: nome que é target e bounded context na mesma categoria", () => {
    const draft = filled();
    draft.alvos[2] = { ...draft.alvos[2]!, categoria: "backend", bc: "api" };
    expect(validateStep(draft, 3).a2_bc).toMatch(/api já é um target em backend/);
  });

  it("passo 2: times vazios usam a sugestão; slug inválido é erro", () => {
    expect(validateStep(filled(), 2)).toEqual({});
    const bad = { ...filled(), times: { squad: "Time Novo", lead: "", release_manager: "" } };
    expect(Object.keys(validateStep(bad, 2))).toEqual(["squad"]);
  });
});

describe("rascunho na URL", () => {
  it("ida e volta em base64url; lixo vira o rascunho inicial", () => {
    const draft = filled();
    expect(decodeDraft(encodeDraft(draft), "monorepo")).toEqual(draft);
    expect(decodeDraft("%%%", "monorepo")).toEqual(defaultDraft("monorepo"));
    expect(decodeDraft(encodeDraft(draft), "single")).toEqual(defaultDraft("single"));
    const hostile = Buffer.from(
      JSON.stringify({
        tipo: "monorepo",
        alvos: Array(50).fill({ stack: "cobol" }),
        alcancado: 99,
      }),
    ).toString("base64url");
    const coerced = decodeDraft(hostile, "monorepo");
    expect(coerced.alvos).toHaveLength(20);
    expect(coerced.alvos[0]?.stack).toBe("dotnet");
    expect(coerced.alcancado).toBe(5);
  });

  it("aplica só os campos do passo; banco desmarcado = não; time igual à sugestão = vazio", () => {
    const draft = filled();
    const step3 = applyFields(draft, 3, { a0_nome: "api2", a2_banco: "on" });
    expect(step3.alvos.map((a) => [a.nome, a.banco])).toEqual([
      ["api2", false],
      ["web", false],
      ["worker", true],
    ]);
    const step2 = applyFields(draft, 2, { squad: "squad-carteira", lead: "lideres" });
    expect(step2.times).toEqual({ squad: "", lead: "lideres", release_manager: "" });
  });
});

describe("navegação do wizard", () => {
  it("avançar com erro fica no passo e mostra os erros; certo, vai ao próximo", () => {
    const empty = defaultDraft("monorepo");
    const stay = navigate(empty, 1, { ir: "avancar", bu: "fin" });
    expect(stay).toMatchObject({ kind: "render", step: 1 });
    if (stay.kind === "render") expect(Object.keys(stay.errors)).toContain("vertical");
    const query = { ir: "avancar", bu: "fin", vertical: "pagamentos", produto: "carteira" };
    const url = location(navigate(empty, 1, query));
    expect(url?.pathname).toBe("/novo/monorepo");
    expect(url?.searchParams.get("passo")).toBe("2");
    expect(decodeDraft(url?.searchParams.get("spec") ?? null, "monorepo")).toMatchObject({
      produto: "carteira",
      alcancado: 2,
    });
  });

  it("voltar não valida; acrescentar e remover target ficam no passo 3", () => {
    expect(
      location(navigate(defaultDraft("monorepo"), 3, { ir: "voltar" }))?.searchParams.get("passo"),
    ).toBe("2");
    const added = location(navigate(filled(), 3, { ir: "adicionar" }));
    expect(added?.hash).toBe("#alvo-3");
    expect(decodeDraft(added?.searchParams.get("spec") ?? null, "monorepo").alvos).toHaveLength(4);
    const removed = location(navigate(filled(), 3, { ir: "remover:0" }));
    const left = decodeDraft(removed?.searchParams.get("spec") ?? null, "monorepo").alvos;
    expect(left.map((a) => a.nome)).toEqual(["web", "worker"]);
  });

  it("URL editada para a revisão com passo errado cai no passo com erro", () => {
    const bad = { ...filled(), produto: "", alcancado: 5 };
    expect(navigate(bad, 5, {})).toMatchObject({ kind: "render", step: 1 });
    const jump = navigate({ ...filled(), alcancado: 4 }, 1, { ir: "passo:5" });
    expect(location(jump)?.searchParams.get("passo")).toBe("4");
    expect(stepHref(filled(), 2, "x")).toMatch(/^\/novo\/monorepo\?passo=2&spec=.+#x$/);
  });
});

describe("prévia dos arquivos", () => {
  it("monorepo: skills de IA, CODEOWNERS, overlays e Liquibase só onde há banco", () => {
    const paths = previewFiles(toSpec(filled(), "ana")).map((f) => f.path);
    for (const path of [
      "AGENTS.md",
      "CLAUDE.md",
      ".claude/skills/novo-target/SKILL.md",
      ".github/CODEOWNERS",
      "apps/backend/api/api.sln",
      "apps/services/cobranca/worker/pom.xml",
      "infra/kubernetes/kustomize/web/overlays/prod/kustomization.yaml",
      "infra/database/liquibase/cobranca-worker/changelog-master.xml",
      "carteira.code-workspace",
    ]) {
      expect(paths).toContain(path);
    }
    expect(paths).not.toContain("infra/database/liquibase/web/changelog-master.xml");
  });

  it("single: arquivos do app na raiz, sem skills de monorepo; árvore com pastas antes", () => {
    const spec = toSpec({ ...filled(), tipo: "single", alvos: [filled().alvos[0]!] }, "ana");
    const paths = previewFiles(spec).map((f) => f.path);
    expect(paths).toContain("Dockerfile");
    expect(paths).toContain("root.sln");
    expect(paths).not.toContain(".claude/skills/novo-target/SKILL.md");
    const tree = previewTree(spec);
    expect(tree.name).toBe("fin-pagamentos-carteira");
    expect(tree.children[0]?.folder).toBe(true);
    expect(tree.children.at(-1)?.folder).toBe(false);
  });
});
