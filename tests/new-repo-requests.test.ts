import { afterEach, describe, expect, it, vi } from "vitest";
import { requestTimeline } from "@/features/new-repo/timeline";
import { parseSent, pedidoEnviadoHref } from "@/features/new-repo/routes";
import { parseOrgRepositories } from "@/lib/data/parse-delivery";
import {
  isRequestIssue,
  newRepoIssue,
  parseRequestSpec,
  requestState,
  toRepoRequest,
  toRequestEvents,
  type RawIssue,
} from "@/lib/data/repo-requests";
import { createReportSource } from "@/lib/data/source";
import { FixtureSource } from "@/lib/fixtures/fixture-source";
import { openNewRepoIssue, readRepoRequests } from "@/lib/github/new-repo";

const issue = (over: Partial<RawIssue> = {}): RawIssue => ({
  number: 7,
  title: "hermes: criar fin-pag-pix",
  state: "open",
  labels: [{ name: "hermes-novo-repo" }],
  created_at: "2026-12-01T10:00:00Z",
  body: 'texto\n```json\n{"tipo":"single","nome":"fin-pag-pix","pedido_por":"ana","alvos":[{"nome":"root","bc":null,"stack":"java","banco":true}],"seguranca":{"nivel":"bronze","modo":"warn"}}\n```\n',
  ...over,
});

describe("pedidos: estado e spec a partir da issue", () => {
  it("estado pelas etiquetas e por estar aberta", () => {
    expect(requestState(true, ["hermes-novo-repo"])).toBe("aguardando");
    expect(requestState(true, ["aprovado"])).toBe("criando");
    expect(requestState(true, ["criando"])).toBe("criando");
    expect(requestState(false, ["aprovado", "pronto"])).toBe("pronto");
    expect(requestState(true, ["recusado"])).toBe("recusado");
    expect(requestState(false, [])).toBe("recusado");
  });

  it("lê o spec do primeiro bloco json que pareça um spec; sem ele, nome pelo título", () => {
    const request = toRepoRequest(issue());
    expect(request).toMatchObject({ nome: "fin-pag-pix", state: "aguardando" });
    expect(request.spec).toMatchObject({ tipo: "single", pedidoPor: "ana", nivel: "bronze" });
    expect(request.spec?.alvos).toEqual([{ id: "root", stack: "java", banco: true }]);
    expect(parseRequestSpec("```json\n{quebrado\n```\n```json\n{}\n```")).toBeNull();
    expect(toRepoRequest(issue({ body: null })).nome).toBe("fin-pag-pix");
  });

  it("linha do tempo: aceito por quem aplicou a etiqueta; recusado fecha a história", () => {
    const events = toRequestEvents([
      {
        event: "labeled",
        label: { name: "aprovado" },
        actor: { login: "carla" },
        created_at: "2026-12-01T11:00:00Z",
      },
      {
        event: "labeled",
        label: { name: "bug" },
        actor: { login: "x" },
        created_at: "2026-12-01T11:00:00Z",
      },
      { event: "commented", created_at: "2026-12-01T11:01:00Z" },
    ]);
    expect(events).toEqual([{ kind: "aprovado", at: "2026-12-01T11:00:00Z", actor: "carla" }]);
    const creating = requestTimeline(
      toRepoRequest(issue({ labels: ["hermes-novo-repo", "aprovado"] })),
      events,
    );
    expect(creating.map((m) => [m.key, m.status])).toEqual([
      ["pedido", "done"],
      ["aguardando", "done"],
      ["criando", "current"],
      ["pronto", "todo"],
    ]);
    expect(creating[2]?.text).toContain("carla");
    const refused = requestTimeline(
      toRepoRequest(issue({ state: "closed", labels: ["recusado"] })),
      [],
    );
    expect(refused.map((m) => m.status)).toEqual(["done", "done", "failed"]);
  });

  it("depois do envio: o pedido aberto; no exemplo, o aviso com o nome que confere", () => {
    expect(pedidoEnviadoHref("fin-pag-pix", { issue: 12, simulated: false })).toBe(
      "/novo/pedidos/12",
    );
    const href = pedidoEnviadoHref("fin-pag-pix", { issue: null, simulated: true });
    const query = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(parseSent(query)).toEqual({ nome: "fin-pag-pix", simulated: true });
    expect(parseSent({ enviado: "<script>" })).toBeNull();
  });

  it("pedido inválido: estado e linha do tempo com o erro", () => {
    expect(requestState(true, ["hermes-novo-repo", "invalido"])).toBe("invalido");
    expect(requestState(true, ["invalido", "criando"])).toBe("criando");
    const timeline = requestTimeline(toRepoRequest(issue({ labels: ["invalido"] })), []);
    expect(timeline[0]).toMatchObject({ key: "invalido", status: "failed" });
  });

  it("issue de pedido: título, resumo e o pedido no primeiro bloco json", () => {
    const spec = {
      version: 1,
      tipo: "monorepo",
      nome: "fin-pag-pix",
      produto: "pix",
      descricao: "Pix.",
      pedido_por: "ana",
      alvos: [{ categoria: "backend", nome: "api", bc: "cobranca", stack: "java", banco: true }],
      seguranca: { nivel: "bronze", modo: "warn" },
    };
    const { title, body } = newRepoIssue(spec);
    expect(title).toBe("hermes: criar fin-pag-pix");
    expect(body).toContain("@ana");
    expect(body).toContain("`cobranca-api`: java, com banco");
    expect(body).toContain("/aprovar");
    const block = /```json\n([\s\S]*?)\n```/.exec(body)?.[1];
    expect(JSON.parse(block ?? "")).toEqual(spec);
    expect(parseRequestSpec(body)?.nome).toBe("fin-pag-pix");
  });

  it("pedido reconhecido pela etiqueta ou pelo título (antes de o workflow etiquetar)", () => {
    expect(isRequestIssue(issue())).toBe(true);
    expect(isRequestIssue(issue({ labels: [] }))).toBe(true);
    expect(isRequestIssue(issue({ labels: [], title: "outra coisa" }))).toBe(false);
    expect(isRequestIssue(issue({ pull_request: {} }))).toBe(false);
  });

  it("exemplos: quatro pedidos, um em cada estado", async () => {
    const source = new FixtureSource("fixtures");
    const { requests, owner } = await source.listRepoRequests();
    expect(owner).toBe("acme");
    expect(requests.map((r) => r.state)).toEqual(["aguardando", "criando", "pronto", "recusado"]);
    const ready = await source.getRepoRequest(38);
    expect(ready?.events.map((e) => e.kind)).toEqual(["aprovado", "criando", "pronto", "fechado"]);
    expect(await source.getRepoRequest(999)).toBeNull();
  });
});

describe("lista de repositórios do hermes-org.yml", () => {
  it("nome vira <org>/<nome>; outra org fica como está; inválidos saem", () => {
    const text = "governanca:\n  repositorios: [loja, outra/x, 'a/b/c', '', 'bad name']\n";
    expect(parseOrgRepositories(text, "acme")).toEqual(["acme/loja", "outra/x"]);
    expect(parseOrgRepositories("version: 1\n", "acme")).toEqual([]);
  });
});

type Call = { method: string; url: string; body: unknown; auth: string | null };

function mockGitHub(answer: (url: string, method: string) => Response | null): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ method, url, body, auth: new Headers(init?.headers).get("authorization") });
      return answer(url, method) ?? new Response('{"message":"Not Found"}', { status: 404 });
    }),
  );
  return calls;
}

const json = (status: number, data: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("GitHub (mock)", () => {
  afterEach(() => vi.unstubAllGlobals());

  const ISSUE = { title: "hermes: criar fin-pag-pix", body: "corpo" };

  it("abre a issue no repositório da org com a etiqueta, com o token de quem pediu", async () => {
    const calls = mockGitHub((url, method) =>
      method === "POST" && url.endsWith("/issues") ? json(201, { number: 31 }) : null,
    );
    const result = await openNewRepoIssue("ghu_ana", { owner: "acme", repo: ".github" }, ISSUE);
    expect(result).toEqual({ ok: true, issue: 31, simulated: false });
    const [call] = calls;
    expect(call?.url).toContain("/repos/acme/.github/issues");
    expect(call?.body).toEqual({ ...ISSUE, labels: ["hermes-novo-repo"] });
    expect(call?.auth).toBe("token ghu_ana");
  });

  it("etiqueta recusada: abre de novo sem ela (o workflow etiqueta pelo título)", async () => {
    const calls = mockGitHub((_url, method) => {
      if (method !== "POST") return null;
      return calls.length === 1 ? json(422, { message: "x" }) : json(201, { number: 32 });
    });
    const result = await openNewRepoIssue("t", { owner: "acme", repo: ".github" }, ISSUE);
    expect(result).toEqual({ ok: true, issue: 32, simulated: false });
    expect(calls.map((c) => (c.body as { labels: string[] }).labels)).toEqual([
      ["hermes-novo-repo"],
      [],
    ]);
  });

  it("erro do GitHub vira código amigável", async () => {
    mockGitHub((_url, method) => (method === "POST" ? json(404, { message: "x" }) : null));
    const result = await openNewRepoIssue("t", { owner: "acme", repo: ".github" }, ISSUE);
    expect(result).toEqual({ ok: false, code: "not-found", status: 404 });
  });

  it("lê as issues com a etiqueta e deixa PRs de fora", async () => {
    const calls = mockGitHub((url) =>
      url.includes("/issues?")
        ? json(200, [issue(), issue({ number: 8, pull_request: {} })])
        : null,
    );
    const requests = await readRepoRequests(
      (await import("@/lib/github/client")).githubClient("t", "read"),
      { owner: "acme", repo: ".github" },
    );
    expect(requests.map((r) => r.number)).toEqual([7]);
    expect(calls[0]?.url).toContain("labels=hermes-novo-repo");
    expect(calls[0]?.url).toContain("state=all");
  });

  it("GitHubSource: governanca.repositorios mais os extras da env, sem repetir", async () => {
    mockGitHub((url) =>
      url.includes("/contents/hermes-org.yml")
        ? new Response("governanca:\n  repositorios: [loja, estoque]\n")
        : null,
    );
    const source = createReportSource({
      NODE_ENV: "test",
      HERMES_PORTAL_SOURCE: "github",
      HERMES_PORTAL_TOKEN: "t",
      HERMES_PORTAL_ORG_REPO: "acme/.github",
      HERMES_PORTAL_REPOS: "acme/Loja, beta/loja",
    });
    expect((await source.listMonorepos()).map((m) => [m.name, m.repo])).toEqual([
      ["acme~loja", "acme/loja"],
      ["estoque", "acme/estoque"],
      ["beta~loja", "beta/loja"],
    ]);
  });
});
