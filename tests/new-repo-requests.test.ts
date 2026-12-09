import { afterEach, describe, expect, it, vi } from "vitest";
import { requestTimeline } from "@/features/new-repo/timeline";
import { parseSent, pedidoEnviadoHref } from "@/features/new-repo/routes";
import { parseOrgRepositories } from "@/lib/data/parse-delivery";
import {
  parseRequestSpec,
  requestState,
  toRepoRequest,
  toRequestEvents,
  type RawIssue,
} from "@/lib/data/repo-requests";
import { createReportSource } from "@/lib/data/source";
import { FixtureSource } from "@/lib/fixtures/fixture-source";
import { dispatchNewRepo, readRepoRequests } from "@/lib/github/new-repo";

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

  it("aviso de envio: só nome e execução que conferem", () => {
    const href = pedidoEnviadoHref("fin-pag-pix", { runId: "123", simulated: false });
    const query = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(parseSent(query)).toEqual({ nome: "fin-pag-pix", runId: "123", simulated: false });
    expect(parseSent({ enviado: "<script>" })).toBeNull();
    expect(parseSent({ enviado: "fin-x", execucao: "1/../2" })?.runId).toBeNull();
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

  it("dispara o hermes-criar-repo.yml na main do repositório da org com o spec em texto", async () => {
    const calls = mockGitHub((url) => {
      if (url.includes("/dispatches")) return json(204, null);
      if (url.includes("/runs"))
        return json(200, { workflow_runs: [{ id: 55, actor: { login: "ana" } }] });
      return null;
    });
    const spec = '{"version":1}';
    const result = await dispatchNewRepo(
      "ghu_ana",
      { owner: "acme", repo: ".github" },
      spec,
      "ana",
    );
    expect(result).toEqual({ ok: true, runId: "55", simulated: false });
    const dispatch = calls.find((c) => c.url.includes("/dispatches"));
    expect(dispatch?.url).toContain(
      "/repos/acme/.github/actions/workflows/hermes-criar-repo.yml/dispatches",
    );
    expect(dispatch?.body).toEqual({ ref: "main", inputs: { spec } });
    expect(calls.every((c) => c.auth === "token ghu_ana")).toBe(true);
  });

  it("erro do GitHub vira código amigável", async () => {
    mockGitHub((url) => (url.includes("/dispatches") ? json(403, { message: "x" }) : null));
    const result = await dispatchNewRepo("t", { owner: "acme", repo: ".github" }, "{}", null);
    expect(result).toEqual({ ok: false, code: "forbidden", status: 403 });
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
