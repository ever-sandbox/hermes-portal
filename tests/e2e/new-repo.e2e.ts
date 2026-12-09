import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { actionPost, newRepoActionId } from "./actions";
import { sessionCookie, startPortal, type Portal } from "./portal";
import { DATA, GITHUB_ENV, worldState } from "./world";

/** O wizard como o navegador sem JavaScript o usa: formulários GET e a Server Action no fim. */

const ANA = sessionCookie("ana", "ghu_ana");
const BIA = sessionCookie("bia", "ghu_bia");
const CSRF = "c".repeat(64);
const DISPATCH = "/repos/acme/.github/actions/workflows/hermes-criar-repo.yml/dispatches";

interface At {
  path: string;
  passo: string;
  spec: string;
}

const PRODUTO = { bu: "fin", vertical: "pagamentos", produto: "carteira", descricao: "Carteira." };
const ALVOS = {
  a0_categoria: "backend",
  a0_nome: "api",
  a0_stack: "dotnet",
  a0_banco: "on",
  a0_porta: "8080",
  a1_categoria: "services",
  a1_bc: "cobranca",
  a1_nome: "worker",
  a1_stack: "java",
  a1_porta: "8081",
};

describe("pedir repositório novo", () => {
  let portal: Portal;
  const get = (path: string, cookie = ANA) => portal.send(path, { headers: { cookie } });
  const query = (at: At, fields: Record<string, string>) =>
    `${at.path}?${new URLSearchParams({ passo: at.passo, spec: at.spec, ...fields })}`;

  /** Envia o passo e segue o redirecionamento para o próximo. */
  async function send(at: At, fields: Record<string, string>, ir = "avancar"): Promise<At> {
    const reply = await get(query(at, { ...fields, ir }));
    expect(reply.status, reply.body.slice(0, 300)).toBe(307);
    const url = new URL(String(reply.headers.location), "http://x");
    return {
      path: url.pathname,
      passo: url.searchParams.get("passo") ?? "",
      spec: url.searchParams.get("spec") ?? "",
    };
  }

  async function submit(at: At, extra: Record<string, string> = {}, cookie = ANA, csrf = CSRF) {
    const tipo = at.path.endsWith("single") ? "single" : "monorepo";
    const request = actionPost(newRepoActionId(), { csrf, tipo, spec: at.spec, ...extra });
    const reply = await portal.send(at.path, {
      ...request,
      headers: { ...request.headers, cookie: `${cookie}; hermes_csrf=${CSRF}` },
    });
    return new URL(String(reply.headers.location ?? ""), "http://x");
  }

  const dispatches = () => portal.github().filter((c) => c.path === DISPATCH);

  beforeAll(async () => {
    portal = await startPortal({ env: GITHUB_ENV, state: worldState() });
  });
  afterAll(() => portal?.stop());

  it("botões de criar na lista de monorepos e no menu", async () => {
    const home = await get("/monorepos");
    expect(home.body).toContain('href="/novo/monorepo"');
    expect(home.body).toContain('href="/novo/single"');
    expect(home.body).toContain("Novo repositório");
    expect((await get("/novo")).body).toContain("Criar single repo");
  });

  it("monorepo: do passo 1 à revisão, e o pedido sai em nome de quem entrou", async () => {
    let at: At = { path: "/novo/monorepo", passo: "1", spec: "" };
    const first = await get(at.path);
    expect(first.status).toBe(200);
    expect(first.body).toContain('aria-current="step"');
    at = await send(at, PRODUTO);
    expect(at.passo).toBe("2");
    expect((await get(query(at, {}))).body).toContain("squad-carteira-release-manager");
    at = await send(at, {});
    at = await send(at, {}, "adicionar");
    expect(at.passo).toBe("3");
    at = await send(at, ALVOS);
    at = await send(at, { nivel: "silver", modo: "block" });
    expect(at.passo).toBe("5");
    const review = (await get(query(at, {}))).body;
    for (const text of [
      "fin-pagamentos-carteira",
      "cobranca-worker",
      "AGENTS.md",
      "Pedir criação",
    ]) {
      expect(review).toContain(text);
    }
    const done = await submit(at, { pedido_por: "eva" });
    expect(done.pathname).toBe("/novo/pedidos");
    expect(Object.fromEntries(done.searchParams)).toEqual({
      enviado: "fin-pagamentos-carteira",
      execucao: "4242",
    });
    const [call] = dispatches();
    expect(call?.auth).toBe("ghu_ana");
    const body = JSON.parse(call?.body ?? "{}") as { ref: string; inputs: { spec: string } };
    expect(body.ref).toBe("main");
    expect(JSON.parse(body.inputs.spec)).toMatchObject({
      version: 1,
      tipo: "monorepo",
      nome: "fin-pagamentos-carteira",
      pedido_por: "ana",
      times: { squad: "squad-carteira" },
      seguranca: { nivel: "silver", modo: "block" },
      alvos: [
        { categoria: "backend", nome: "api", bc: null, stack: "dotnet", banco: true, porta: 8080 },
        {
          categoria: "services",
          nome: "worker",
          bc: "cobranca",
          stack: "java",
          banco: false,
          porta: 8081,
        },
      ],
    });
    const line = portal
      .logs()
      .split("\n")
      .find((l) => l.includes("repo.requested"));
    expect(JSON.parse(line ?? "{}")).toMatchObject({
      login: "ana",
      nome: "fin-pagamentos-carteira",
      result: "dispatched",
      run: "4242",
    });
    expect(portal.logs()).not.toContain("ghu_ana");
    const sent = (await get(done.pathname + done.search)).body;
    expect(sent).toContain("Pedido enviado");
    expect(sent).toContain("actions/runs/4242");
  });

  it("single: um target root com a stack escolhida", async () => {
    let at: At = { path: "/novo/single", passo: "1", spec: "" };
    at = await send(at, { ...PRODUTO, produto: "recibos" });
    at = await send(at, {});
    at = await send(at, { a0_stack: "angular", a0_porta: "4200" });
    at = await send(at, {});
    expect((await submit(at)).searchParams.get("enviado")).toBe("fin-pagamentos-recibos");
    const spec = JSON.parse(JSON.parse(dispatches().at(-1)?.body ?? "{}").inputs.spec);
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
  });

  it("erros ficam no passo, com resumo e campos marcados; nada é disparado", async () => {
    const before = dispatches().length;
    const step1 = await get(
      query(
        { path: "/novo/monorepo", passo: "1", spec: "" },
        { ...PRODUTO, bu: "Fin X", ir: "avancar" },
      ),
    );
    expect(step1.status).toBe(200);
    expect(step1.body).toContain("Corrija 1 campo para continuar");
    expect(step1.body).toMatch(
      /id="campo-bu"[^>]*aria-invalid="true"|aria-invalid="true"[^>]*id="campo-bu"/,
    );
    let at: At = { path: "/novo/monorepo", passo: "1", spec: "" };
    at = await send(at, PRODUTO);
    at = await send(at, {});
    const bad = await get(
      query(at, {
        a0_nome: "web",
        a0_stack: "angular",
        a0_banco: "on",
        a0_porta: "80",
        ir: "avancar",
      }),
    );
    expect(bad.body).toContain("Angular não tem banco");
    expect(bad.body).toContain("Porta de 1024 a 65535");
    expect(dispatches().length).toBe(before);
  });

  it("CSRF errado, nome já pedido e quem não lê o repositório da org não disparam", async () => {
    const before = dispatches().length;
    let at: At = { path: "/novo/monorepo", passo: "1", spec: "" };
    at = await send(at, PRODUTO);
    at = await send(at, {});
    at = await send(at, {});
    at = await send(at, {});
    expect((await submit(at, {}, ANA, "x".repeat(64))).searchParams.get("erro")).toBe("csrf");
    let taken: At = { path: "/novo/monorepo", passo: "1", spec: "" };
    taken = await send(taken, { ...PRODUTO, produto: "existente" });
    for (let i = 0; i < 3; i += 1) taken = await send(taken, {});
    expect((await submit(taken)).searchParams.get("erro")).toBe("exists");
    expect((await submit(at, {}, BIA)).searchParams.get("erro")).toBe("not-found");
    expect(dispatches().length).toBe(before + 1);
    expect(dispatches().at(-1)?.auth).toBe("ghu_bia");
  });

  it("sem sessão, a Server Action não dispara nada", async () => {
    const before = dispatches().length;
    const request = actionPost(newRepoActionId(), { csrf: CSRF, tipo: "monorepo", spec: "" });
    const reply = await portal.send("/novo/monorepo", request);
    expect([307, 401, 405]).toContain(reply.status);
    expect(dispatches().length).toBe(before);
  });

  it("pedidos: lista e detalhe com os estados; quem não lê o .github não vê nada", async () => {
    const list = (await get("/novo/pedidos")).body;
    for (const state of ["Aguardando aceite", "Criando", "Pronto", "Recusado"])
      expect(list).toContain(state);
    expect(list).toContain("marcaorg-3");
    const creating = (await get("/novo/pedidos/4")).body;
    expect(creating).toContain("Aceito por carla");
    expect(creating).toContain('aria-current="step"');
    const ready = (await get("/novo/pedidos/5")).body;
    expect(ready).toContain("https://github.com/acme/marcaorg-5");
    expect((await get("/novo/pedidos/99")).status).toBe(404);
    for (const path of ["/novo/pedidos", "/novo/pedidos/4", "/novo"]) {
      expect((await get(path, BIA)).body.match(DATA)?.[0], path).toBeUndefined();
    }
    expect((await get("/novo/pedidos", BIA)).body).toContain("Você não lê o repositório da org");
  });
});
