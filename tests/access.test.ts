import { afterEach, describe, expect, it, vi } from "vitest";
import { clientAddress, secureCookies, trustedProxies } from "@/lib/auth/env";
import { readAuthConfig } from "@/lib/auth/config";
import { RateLimiter } from "@/lib/auth/rate-limit";
import { gateRequest } from "@/lib/auth/request-gate";
import { endSession, openSession, seal, sessionKey, type Session } from "@/lib/auth/session";
import { parseAccess } from "@/lib/data/access-entries";
import { ScopedSource } from "@/lib/data/scoped-source";
import { checkStartup } from "@/lib/data/startup";
import { FixtureSource } from "@/lib/fixtures/fixture-source";
import { SessionRefusedError, isMemberOfAny, readableRepos } from "@/lib/github/access";
import { readGitHubConfig } from "@/lib/github/config";
import { monorepoNames } from "@/lib/github/names";
import { authorizeUrl, exchangeCode, revokeToken } from "@/lib/github/oauth";

const SECRET = "s".repeat(40);
const OLD = "o".repeat(40);
const OAUTH = {
  HERMES_PORTAL_OAUTH_CLIENT_ID: "Iv1.abc",
  HERMES_PORTAL_OAUTH_CLIENT_SECRET: "segredo",
  HERMES_PORTAL_SESSION_SECRET: SECRET,
};
const GITHUB = {
  NODE_ENV: "test",
  HERMES_PORTAL_SOURCE: "github",
  HERMES_PORTAL_TOKEN: "r",
  HERMES_PORTAL_REPOS: "acme/a",
} as const;

const now = () => Math.floor(Date.now() / 1000);
const cookie = (session: Partial<Session>, secret = SECRET) =>
  seal({ login: "ana", token: "t", exp: now() + 60, ...session }, sessionKey(secret, "session"));

afterEach(() => vi.unstubAllGlobals());

describe("configuração fecha, não abre", () => {
  it("fonte github sem login é erro; o escape só existe fora de produção", () => {
    expect(readAuthConfig(GITHUB)).toMatchObject({ open: false, oauth: null });
    expect(readAuthConfig(GITHUB).errors.join()).toMatch(/exige login/);
    const dev = { ...GITHUB, HERMES_PORTAL_DEV_NO_AUTH: "true" };
    expect(readAuthConfig(dev)).toMatchObject({ open: true, errors: [] });
    expect(checkStartup(dev).warnings.join()).toMatch(/PORTAL SEM LOGIN/);
    const prod = { ...dev, NODE_ENV: "production" as const };
    expect(readAuthConfig(prod).open).toBe(false);
    expect(readAuthConfig({ ...prod, ...OAUTH }).errors.join()).toMatch(/só de desenvolvimento/);
  });

  it("login pela metade nunca abre, nem com exemplos", () => {
    const partial = readAuthConfig({ HERMES_PORTAL_OAUTH_CLIENT_ID: "Iv1.abc" });
    expect(partial.open).toBe(false);
    expect(partial.errors).toHaveLength(1);
    const short = readAuthConfig({ ...OAUTH, HERMES_PORTAL_SESSION_SECRET: "x" });
    expect(short).toMatchObject({ open: false, oauth: null });
  });

  it("token de disparo só fora de produção", () => {
    const env = { HERMES_PORTAL_TOKEN: "r", HERMES_PORTAL_DISPATCH_TOKEN: "w" };
    expect(readAuthConfig(env).dispatchToken).toBe("w");
    const production = readAuthConfig({ ...env, NODE_ENV: "production" });
    expect(production.dispatchToken).toBeNull();
    expect(production.notice).toMatch(/recusado/);
    const reuse = {
      HERMES_PORTAL_TOKEN: "r",
      HERMES_PORTAL_DISPATCH_USES_READ_TOKEN: "true",
      NODE_ENV: "production",
    };
    expect(readAuthConfig(reuse).dispatchToken).toBeNull();
  });

  it("cookies Secure em produção; http só em localhost e por opção", () => {
    const prod = { NODE_ENV: "production" };
    const local = { ...prod, HERMES_PORTAL_ALLOW_HTTP_LOCALHOST: "true" };
    expect(secureCookies(prod, "localhost:3000", null)).toBe(true);
    expect(secureCookies(local, "localhost:3000", "http")).toBe(false);
    expect(secureCookies(local, "localhost:3000", "https")).toBe(true);
    expect(secureCookies(local, "localhost.acme.example", "http")).toBe(true);
    expect(secureCookies(local, "portal.acme.example", "http")).toBe(true);
    expect(secureCookies({}, "localhost:3000", null)).toBe(false);
  });

  it("GitHub App não pede escopo; OAuth App pede e pode ser proibido", () => {
    const app = readAuthConfig(OAUTH).oauth;
    expect(app?.app).toBe("github-app");
    expect(authorizeUrl(app!, "x")).not.toContain("scope");
    const classic = { ...OAUTH, HERMES_PORTAL_OAUTH_CLIENT_ID: "Ov23abc" };
    expect(authorizeUrl(readAuthConfig(classic).oauth!, "x", true)).toMatch(
      /scope=repo.*prompt=select_account/,
    );
    const strict = { ...classic, HERMES_PORTAL_REQUIRE_GITHUB_APP: "true" };
    expect(readAuthConfig(strict)).toMatchObject({ oauth: null, open: false });
  });
});

describe("sessão", () => {
  const secrets = { sessionSecret: SECRET, previousSecret: OLD };

  it("rotação: lê com o segredo atual e o anterior", () => {
    expect(openSession(cookie({}), secrets)?.login).toBe("ana");
    expect(openSession(cookie({}, OLD), secrets)?.login).toBe("ana");
    expect(openSession(cookie({}, OLD), { ...secrets, previousSecret: null })).toBeNull();
    expect(openSession(cookie({}, "x".repeat(40)), secrets)).toBeNull();
  });

  it("vencida, vazia ou encerrada não vale", () => {
    expect(openSession(cookie({ exp: now() - 1 }), secrets)).toBeNull();
    expect(openSession(cookie({ login: "" }), secrets)).toBeNull();
    expect(openSession(cookie({ token: "" }), secrets)).toBeNull();
    const sealed = cookie({ token: "encerrado" });
    const session = openSession(sealed, secrets);
    expect(session).not.toBeNull();
    endSession(session!);
    expect(openSession(sealed, secrets)).toBeNull();
    expect(openSession(cookie({ token: "outro" }), secrets)).not.toBeNull();
  });

  it("primeira barreira: só rota aberta exata, só leitura, e configuração ruim fecha tudo", () => {
    const config = readAuthConfig({ ...GITHUB, ...OAUTH });
    const gate = (method: string, path: string, value?: string) =>
      gateRequest({ method, path, cookie: value }, config);
    expect(gate("GET", "/entrar")).toBe("pass");
    expect(gate("GET", "/entrar/x")).toBe("login");
    expect(gate("GET", "/auth/login/../../monorepos")).toBe("login");
    expect(gate("HEAD", "/monorepos")).toBe("login");
    expect(gate("POST", "/entrar")).toBe("unauthorized");
    expect(gate("GET", "/monorepos", "presente")).toBe("login");
    expect(gate("POST", "/monorepos", cookie({}))).toBe("pass");
    const broken = readAuthConfig(GITHUB);
    expect(gateRequest({ method: "GET", path: "/healthz", cookie: undefined }, broken)).toBe(
      "unavailable",
    );
  });
});

describe("quem pode entrar", () => {
  it("HERMES_PORTAL_ACCESS aceita org e org*time; vazio = orgs dos repositórios", () => {
    expect(parseAccess(undefined, ["acme/a", "Acme/b", "beta/c"])).toEqual([
      { org: "Acme", team: null },
      { org: "beta", team: null },
    ]);
    expect(parseAccess("acme*plataforma, beta", [])).toEqual([
      { org: "acme", team: "plataforma" },
      { org: "beta", team: null },
    ]);
    expect(() => parseAccess("acme, a*b*c", [])).toThrow(/HERMES_PORTAL_ACCESS/);
  });

  function octokit(answers: Record<string, unknown>) {
    const reply = async (key: string) => {
      const answer = answers[key];
      if (typeof answer === "number") throw Object.assign(new Error(key), { status: answer });
      return { data: { state: answer } };
    };
    return {
      rest: {
        orgs: { getMembershipForUser: ({ org }: { org: string }) => reply(org) },
        teams: {
          getMembershipForUserInOrg: (p: { org: string; team_slug: string }) =>
            reply(`${p.org}*${p.team_slug}`),
        },
      },
    } as never;
  }
  const org = (name: string, team: string | null = null) => ({ org: name, team });

  it("membro ativo entra; convidado, de fora ou em dúvida não", async () => {
    const check = (answers: Record<string, unknown>, ...entries: ReturnType<typeof org>[]) =>
      isMemberOfAny(octokit(answers), entries, "ana");
    expect(await check({ acme: "active" }, org("acme"))).toBe(true);
    expect(await check({ acme: "pending" }, org("acme"))).toBe(false);
    expect(await check({ acme: 404 }, org("acme"))).toBe(false);
    expect(await check({ acme: 404, "beta*x": "active" }, org("acme"), org("beta", "x"))).toBe(
      true,
    );
    await expect(check({ acme: 403 }, org("acme"))).rejects.toThrow();
    expect(await check({ acme: 403, beta: "active" }, org("acme"), org("beta"))).toBe(true);
    expect(await check({}, org("Ana"))).toBe(true);
    expect(await check({})).toBe(false);
  });

  function github(answers: Record<string, [number, Record<string, string>?]>) {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const repo = String(input).split("/repos/")[1] ?? "";
      const [status, headers] = answers[repo] ?? [404];
      return new Response("{}", {
        status,
        headers: { "content-type": "application/json", ...headers },
      });
    });
    vi.stubGlobal("fetch", fetchMock);
  }

  it("lê repositório por repositório com o token da pessoa", async () => {
    github({ "acme/a": [200], "acme/b": [404], "acme/c": [403], "acme/D": [200] });
    const set = await readableRepos("ghu", ["acme/a", "acme/b", "acme/c", "acme/D"]);
    expect([...set]).toEqual(["acme/a", "acme/d"]);
  });

  it("401 encerra; cota estourada e queda do GitHub não viram 'sem acesso' nem 'com acesso'", async () => {
    github({ "acme/a": [401] });
    await expect(readableRepos("ghu", ["acme/a"])).rejects.toBeInstanceOf(SessionRefusedError);
    github({ "acme/a": [403, { "x-ratelimit-remaining": "0" }] });
    await expect(readableRepos("ghu", ["acme/a"])).rejects.toMatchObject({ status: 403 });
    github({ "acme/a": [502] });
    await expect(readableRepos("ghu", ["acme/a"])).rejects.toMatchObject({ status: 502 });
  });
});

describe("a fonte vista por uma pessoa", () => {
  const inner = new FixtureSource("fixtures");
  const only = new ScopedSource(inner, new Set(["acme/estoque"]));
  const none = new ScopedSource(inner, new Set<string>());

  it("cada método responde como se o repositório não existisse", async () => {
    expect((await only.listMonorepos()).map((m) => m.name)).toEqual(["estoque"]);
    expect((await only.listRuns("estoque")).length).toBeGreaterThan(0);
    for (const source of [only, none]) {
      expect(await source.listRuns("loja-web")).toEqual([]);
      expect(await source.getRun("loja-web", "9001")).toBeNull();
      expect(await source.listReleases("loja-web")).toEqual([]);
      expect((await source.getDelivery("loja-web")).overlays).toEqual([]);
      expect(await source.getPromoteWorkflow("loja-web")).toBe("unknown");
    }
    expect(await none.listMonorepos()).toEqual([]);
  });

  it("nomes de times e repositórios alheios não aparecem", async () => {
    const text = JSON.stringify(await only.listTeams());
    expect(text).toContain("acme/estoque");
    expect(text).not.toMatch(/loja|frota|relatorios|Vendas|Dados/);
    const notice = { teams: [], origin: "none" as const, notice: "não leu os times de outra-org" };
    const noisy = Object.assign(Object.create(inner), { listTeams: async () => notice });
    expect((await new ScopedSource(noisy, new Set()).listTeams()).notice).not.toContain(
      "outra-org",
    );
  });

  it("governança: sem ler o repositório dela, a regra vale mas o texto livre some", async () => {
    const governance = {
      devMode: { expires: "2026-12-31", reason: "motivo interno", selfApproval: true },
      repoDevModeAllowed: true,
      admins: [],
      source: "acme/.github/hermes-org.yml",
      error: null,
    };
    const source = Object.assign(Object.create(inner), {
      governanceRepo: "acme/.github",
      getGovernance: async () => governance,
    });
    const hidden = await new ScopedSource(source, new Set()).getGovernance();
    expect(hidden).toMatchObject({ devMode: { expires: "2026-12-31", reason: null } });
    expect(JSON.stringify(hidden)).not.toContain("acme/.github");
    const reader = new ScopedSource(source, new Set(["acme/.github"]));
    expect(await reader.getGovernance()).toEqual(governance);
  });
});

describe("repositórios homônimos", () => {
  it("cada um tem um nome próprio na URL", () => {
    const names = monorepoNames(["acme/loja", "beta/Loja", "acme/estoque"]);
    expect([...names.values()]).toEqual(["acme~loja", "beta~Loja", "estoque"]);
  });

  it("repetição na configuração (mesmo com outra caixa) não vira homônimo", () => {
    const env = { ...GITHUB, HERMES_PORTAL_REPOS: "acme/a, Acme/A, acme/b" };
    expect(readGitHubConfig(env).repos).toEqual(["acme/a", "acme/b"]);
  });
});

describe("limites", () => {
  it("janela fixa por chave, com espera", () => {
    let time = 0;
    const limiter = new RateLimiter(2, 60_000, () => time);
    expect([limiter.hit("a"), limiter.hit("a"), limiter.hit("a"), limiter.hit("b")]).toEqual([
      0, 0, 60, 0,
    ]);
    time = 59_500;
    expect(limiter.hit("a")).toBe(1);
    time = 60_000;
    expect(limiter.hit("a")).toBe(0);
  });

  it("endereço só do proxy de confiança: o que o cliente escreve antes não conta", () => {
    expect(clientAddress("1.1.1.1", 0)).toBeNull();
    expect(clientAddress("9.9.9.9, 1.1.1.1", 1)).toBe("1.1.1.1");
    expect(clientAddress("9.9.9.9, 1.1.1.1, 10.0.0.1", 2)).toBe("1.1.1.1");
    expect(clientAddress("1.1.1.1", 2)).toBeNull();
    expect(clientAddress(null, 1)).toBeNull();
    expect(trustedProxies({})).toBe(0);
    expect(trustedProxies({ HERMES_PORTAL_TRUSTED_PROXIES: "muitos" })).toBeNaN();
  });
});

describe("token da pessoa", () => {
  const client = { clientId: "Iv1.abc", clientSecret: "segredo", app: "github-app" as const };
  const reply = (status: number, body: unknown = {}) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(status === 204 ? null : JSON.stringify(body), { status })),
    );

  it("revoga com as credenciais do app; token já morto não é erro, outra falha é", async () => {
    reply(204);
    await revokeToken(client, "ghu_x");
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(url).toBe("https://api.github.com/applications/Iv1.abc/token");
    expect(init).toMatchObject({ method: "DELETE", body: '{"access_token":"ghu_x"}' });
    reply(404);
    await revokeToken(client, "ghu_x");
    reply(500);
    await expect(revokeToken(client, "ghu_x")).rejects.toThrow(/500/);
  });

  it("token de outro tipo de app não serve", async () => {
    reply(200, { access_token: "gho_x" });
    expect(await exchangeCode(client, "c")).toBeNull();
  });
});
