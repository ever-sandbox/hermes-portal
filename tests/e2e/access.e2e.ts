import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { actionPost, promoteActionId, signOutActionId } from "./actions";
import { SECRET, sessionCookie, startPortal, type Portal, type Reply } from "./portal";
import { DATA, GITHUB_ENV, OAUTH_ENV, appRoutes, worldState } from "./world";

const ANA = sessionCookie("ana", "ghu_ana");
const BIA = sessionCookie("bia", "ghu_bia");
const CSRF = "c".repeat(64);

const setCookies = (reply: Reply) => [reply.headers["set-cookie"] ?? []].flat();
const cookieOf = (reply: Reply, name: string) =>
  setCookies(reply).find((c) => c.startsWith(`${name}=`) && !c.startsWith(`${name}=;`));
const pair = (cookie: string) => cookie.split(";")[0] ?? "";

describe("cada pessoa só vê o que lê no GitHub", () => {
  let portal: Portal;
  const get = (path: string, cookie: string, headers: Record<string, string> = {}) =>
    portal.send(path, { headers: { cookie, ...headers } });
  beforeAll(async () => {
    portal = await startPortal({ env: GITHUB_ENV, state: worldState() });
  });
  afterAll(() => portal?.stop());

  it("Ana lê tudo, com os homônimos separados por org (e enche os caches do processo)", async () => {
    const home = await get("/monorepos", ANA);
    for (const name of ["acme~loja", "beta~loja", "cofre"]) expect(home.body).toContain(name);
    const acme = await get("/monorepos/acme~loja/targets", ANA);
    const beta = await get("/monorepos/beta~loja/targets", ANA);
    expect(acme.body).toContain("acme/loja");
    expect(acme.body).not.toContain("beta/loja");
    expect(beta.body).toContain("beta/loja");
    expect((await get("/monorepos/beta~loja/runs/2", ANA)).body).toContain("marcabeta");
    expect((await get("/monorepos/loja/targets", ANA)).status).toBe(404);
    for (const route of appRoutes().filter((r) => /^\/(monorepos|metricas)\//.test(r))) {
      expect([200, 307], route).toContain((await get(route, ANA)).status);
    }
  });

  it("Bia, com os caches quentes, não vê nada do cofre nem da outra org", async () => {
    expect((await get("/monorepos", BIA)).body).toContain("acme~loja");
    const others = appRoutes().filter((r) => /^\/(monorepos|metricas)\//.test(r));
    const paths = [...others, ...others.map((r) => r.replace("/cofre", "/beta~loja"))];
    for (const path of ["/monorepos", "/monorepos?q=cofre", "/metricas", ...paths]) {
      for (const headers of [{}, { RSC: "1" }, { RSC: "1", "Next-Router-Prefetch": "1" }]) {
        const reply = await get(path, BIA, headers as Record<string, string>);
        const leak = reply.body.match(/marca(cofre|beta)|acme\/cofre|beta\/loja/)?.[0];
        expect(leak, `${path} ${JSON.stringify(headers)}`).toBeUndefined();
      }
    }
    expect((await get("/monorepos/cofre/targets", BIA)).status).toBe(404);
    expect((await get("/metricas/cofre", BIA)).status).toBe(404);
  });

  it("políticas: quem não é admin recebe 404 sem dados", async () => {
    for (const path of appRoutes().filter((r) => r.startsWith("/politicas"))) {
      const reply = await get(path, BIA);
      expect(reply.status, path).toBe(404);
      expect(reply.body, path).not.toMatch(/Política de uso do GitHub|POL-ACME|Poucos owners/);
    }
  });

  it("fora da org: página clara, sem dado algum, mesmo com sessão válida", async () => {
    const cookie = sessionCookie("eva", "ghu_eva");
    for (const path of ["/monorepos", "/monorepos/acme~loja/targets", "/politicas"]) {
      const reply = await get(path, cookie);
      expect(reply.status, path).toBe(307);
      expect(reply.headers.location, path).toBe("/sem-acesso");
      expect(reply.body.match(DATA)?.[0], path).toBeUndefined();
      const rsc = await get(path, cookie, { RSC: "1" });
      expect(rsc.body.match(DATA)?.[0], path).toBeUndefined();
    }
    expect((await get("/sem-acesso", cookie)).body).toContain("Sua conta não tem acesso");
  });

  it("membro sem nenhum repositório: lista vazia que explica", async () => {
    const reply = await get("/monorepos", sessionCookie("bia", "ghu_nada"));
    expect(reply.status).toBe(200);
    expect(reply.body).toContain("Nenhum monorepo que você possa ler");
    expect(reply.body.match(DATA)?.[0]).toBeUndefined();
  });

  it("token recusado pelo GitHub encerra a sessão, sem laço de redirecionamento", async () => {
    const cookie = sessionCookie("ana", "ghu_revogado");
    const reply = await get("/monorepos", cookie);
    expect(reply.headers.location).toMatch(/^\/entrar/);
    expect(reply.body.match(DATA)?.[0]).toBeUndefined();
    const login = await get("/entrar", cookie);
    expect(login.status).toBe(200);
    expect(login.body).toContain("Entrar com GitHub");
  });

  it("Server Action: CSRF errado, repositório alheio e sessão de fora não disparam", async () => {
    const id = promoteActionId();
    const post = async (session: string, csrf: string, monorepo: string) => {
      const request = actionPost(id, { monorepo, csrf });
      const cookie = `${session}; hermes_csrf=${CSRF}`;
      const reply = await portal.send("/monorepos/acme~loja/ambientes", {
        ...request,
        headers: { ...request.headers, cookie },
      });
      expect(reply.body.match(/marca(cofre|beta)/)?.[0]).toBeUndefined();
      return String(reply.headers.location ?? "");
    };
    expect(await post(BIA, "x".repeat(64), "acme~loja")).toContain("promocao=csrf");
    expect(await post(BIA, CSRF, "cofre")).toContain("promocao=invalid");
    expect(await post(BIA, CSRF, "beta~loja")).toContain("promocao=invalid");
    expect(await post(sessionCookie("eva", "ghu_eva"), CSRF, "acme~loja")).toBe("/sem-acesso");
    expect(portal.github().some((c) => c.path.includes("/dispatches"))).toBe(false);
  });
});

describe("acesso que muda ou não dá para conferir", () => {
  let portal: Portal;
  beforeAll(async () => {
    const down = { ...worldState(), membershipDown: true };
    portal = await startPortal({ env: GITHUB_ENV, state: down });
  });
  afterAll(() => portal?.stop());

  it("falha ao conferir a org fecha; quando volta, abre (a falha não fica em cache)", async () => {
    const closed = await portal.send("/monorepos", { headers: { cookie: ANA } });
    expect(closed.status).toBe(500);
    expect(closed.body.match(DATA)?.[0]).toBeUndefined();
    portal.setState(worldState());
    const open = await portal.send("/monorepos", { headers: { cookie: ANA } });
    expect(open.body).toMatch(DATA);
  });
});

describe("login e saída", () => {
  let portal: Portal;
  beforeAll(async () => {
    const env = { ...GITHUB_ENV, HERMES_PORTAL_SESSION_SECRET_PREVIOUS: "anterior-".repeat(6) };
    portal = await startPortal({ env, state: worldState() });
  });
  afterAll(() => portal?.stop());

  async function login(code: string, headers: Record<string, string> = {}) {
    const start = await portal.send("/auth/login?voltar=/monorepos/cofre", { headers });
    const state = new URL(String(start.headers.location)).searchParams.get("state");
    const stateCookie = cookieOf(start, "hermes_oauth_state") ?? "";
    return portal.send(`/auth/callback?code=${code}&state=${state}`, {
      headers: { ...headers, cookie: pair(stateCookie) },
    });
  }

  it("quem é da org entra: cookie Secure, httpOnly, e volta à página pedida", async () => {
    const reply = await login("code-ana");
    expect(reply.headers.location).toBe("/monorepos/cofre");
    const cookie = cookieOf(reply, SESSION_COOKIE) ?? "";
    expect(cookie).toMatch(/; Secure/i);
    expect(cookie).toMatch(/; HttpOnly/i);
    expect(cookie).not.toContain("ghu_ana");
    const page = await portal.send("/monorepos/cofre", { headers: { cookie: pair(cookie) } });
    expect(page.status).toBe(200);
  });

  it("GitHub App não pede escopo; conta de fora não ganha sessão e o token é revogado", async () => {
    const start = await portal.send("/auth/login");
    expect(new URL(String(start.headers.location)).searchParams.get("scope")).toBeNull();
    const reply = await login("code-eva");
    expect(reply.headers.location).toBe("/sem-acesso");
    expect(cookieOf(reply, SESSION_COOKIE)).toBeUndefined();
    const revoked = portal.github().filter((c) => c.method === "DELETE");
    expect(revoked.map((c) => c.body)).toEqual([JSON.stringify({ access_token: "ghu_eva" })]);
  });

  it("token de OAuth App num portal de GitHub App, state trocado e code ruim não entram", async () => {
    for (const reply of [
      await login("code-oauth-app"),
      await login("code-inexistente"),
      await portal.send("/auth/callback?code=code-ana&state=x"),
    ]) {
      expect(reply.headers.location).toMatch(/^\/entrar\?.*login=erro/);
      expect(cookieOf(reply, SESSION_COOKIE)).toBeUndefined();
    }
  });

  it("cookie de state legítimo com state de outra pessoa não entra", async () => {
    const start = await portal.send("/auth/login");
    const cookie = pair(cookieOf(start, "hermes_oauth_state") ?? "");
    const path = `/auth/callback?code=code-ana&state=${"a".repeat(64)}`;
    const reply = await portal.send(path, { headers: { cookie } });
    expect(reply.headers.location).toMatch(/login=erro/);
    expect(cookieOf(reply, SESSION_COOKIE)).toBeUndefined();
  });

  it("rotação: sessão com o segredo anterior vale; com outro, não", async () => {
    const path = "/monorepos";
    const old = sessionCookie("ana", "ghu_ana", { secret: "anterior-".repeat(6) });
    const other = sessionCookie("ana", "ghu_ana", { secret: "terceiro-".repeat(6) });
    expect((await portal.send(path, { headers: { cookie: old } })).status).toBe(200);
    expect((await portal.send(path, { headers: { cookie: other } })).status).toBe(307);
  });

  it("sair revoga o token e o cookie copiado deixa de valer", async () => {
    const session = sessionCookie("bia", "ghu_bia");
    const headers = { cookie: `${session}; hermes_csrf=${CSRF}` };
    expect((await portal.send("/monorepos", { headers })).status).toBe(200);
    const request = actionPost(signOutActionId(), { csrf: CSRF });
    const out = await portal.send("/monorepos", {
      ...request,
      headers: { ...request.headers, ...headers },
    });
    expect(out.headers.location).toBe("/entrar");
    const revoked = portal.github().filter((c) => c.method === "DELETE");
    expect(revoked.at(-1)?.body).toBe(JSON.stringify({ access_token: "ghu_bia" }));
    const replay = await portal.send("/monorepos", { headers: { cookie: session } });
    expect(replay.status).toBe(307);
    expect(replay.headers.location).toMatch(/\/entrar\?/);
  });

  it("o log conta quem entrou e saiu, sem token nem segredo", () => {
    const logs = portal.logs();
    expect(logs).toMatch(/"event":"auth.login","login":"ana"/);
    expect(logs).toMatch(/"event":"auth.denied","login":"eva"/);
    expect(logs).toMatch(/"event":"auth.logout","login":"bia"/);
    for (const secret of ["ghu_", "gho_", "servidor", "segredo-do-app", SECRET, "code-ana"]) {
      expect(logs.includes(secret), secret).toBe(false);
    }
  });

  it("limite de logins: 429 com Retry-After; as páginas seguem abertas", async () => {
    let last = await portal.send("/auth/login");
    for (let i = 0; i < 65 && last.status !== 429; i += 1) last = await portal.send("/auth/login");
    expect(last.status).toBe(429);
    expect(Number(last.headers["retry-after"])).toBeGreaterThan(0);
    const forged = { "x-forwarded-for": "198.51.100.7" };
    expect((await portal.send("/auth/login", { headers: forged })).status).toBe(429);
    expect((await portal.send("/monorepos", { headers: { cookie: ANA } })).status).toBe(200);
  });
});

describe("disparo: registro e limite", () => {
  let portal: Portal;
  beforeAll(async () => {
    const env = { HERMES_PORTAL_SOURCE: "fixtures", ...OAUTH_ENV };
    portal = await startPortal({ env, state: worldState() });
  });
  afterAll(() => portal?.stop());

  it("registra quem pediu o quê e, passado o limite, recusa", async () => {
    const request = actionPost(promoteActionId(), { monorepo: "estoque", csrf: CSRF });
    const headers = { ...request.headers, cookie: `${ANA}; hermes_csrf=${CSRF}` };
    const results: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const reply = await portal.send("/monorepos/estoque/ambientes", { ...request, headers });
      const location = new URL(String(reply.headers.location), "http://x");
      results.push(location.searchParams.get("promocao") ?? "");
    }
    expect(results).toEqual([...Array(6).fill("simulado"), "too-many"]);
    const line = portal
      .logs()
      .split("\n")
      .find((l) => l.includes("promotion.requested"));
    expect(JSON.parse(line ?? "{}")).toMatchObject({
      login: "ana",
      repo: "acme/estoque",
      environment: "homolog",
      result: "simulated",
    });
    expect(portal.logs()).not.toContain("ghu_ana");
  });
});
