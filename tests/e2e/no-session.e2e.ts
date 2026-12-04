import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PUBLIC_PATHS } from "@/lib/auth/paths";
import { actionPost, promoteActionId } from "./actions";
import { sessionCookie, startPortal, type Portal, type SendOptions } from "./portal";
import { DATA, GITHUB_ENV, appRoutes, worldState } from "./world";

const ROUTES = appRoutes();
const OTHER_PATHS = [
  "/monorepos/cofre/nao-existe",
  "/nao-existe",
  "/monorepos/",
  "//monorepos",
  "/./monorepos",
  "/entrar/../monorepos",
  "/entrar/%2e%2e/monorepos/cofre/targets",
  "/entrar%2f..%2fmonorepos",
  "/brand/%2e%2e/monorepos",
  "/brand/..%2fmonorepos",
  "/_next/static/%2e%2e/%2e%2e/monorepos",
  "/_next/data/x/monorepos.json",
  "/monorepos.rsc",
  "/monorepos/cofre/targets.rsc",
  "/monorepos.segments/_tree.segment.rsc",
  "/_next/image?url=%2Fmonorepos&w=64&q=75",
];

/** Estado de roteador fabricado: diz que o layout (onde havia a conferência) já está na tela. */
function stateTree(path: string): string {
  const leaf: unknown = ["__PAGE__", {}, null, "refetch"];
  const tree = path
    .split("/")
    .filter(Boolean)
    .reduceRight<unknown>((child, part) => [part, { children: child }], leaf);
  return encodeURIComponent(JSON.stringify(["", { children: tree }, null, null]));
}

const STALE = { expiresIn: -10 };
const FORGED = { secret: "outro-segredo-".repeat(4) };

const ATTACKS: Record<string, (path: string) => SendOptions> = {
  HTML: () => ({}),
  HEAD: () => ({ method: "HEAD" }),
  RSC: () => ({ headers: { RSC: "1" } }),
  "RSC com estado do roteador": (path) => ({
    headers: { RSC: "1", "Next-Router-State-Tree": stateTree(path), "Next-Url": path },
  }),
  prefetch: () => ({ headers: { RSC: "1", "Next-Router-Prefetch": "1", Purpose: "prefetch" } }),
  "prefetch de segmento": () => ({
    headers: { RSC: "1", "Next-Router-Prefetch": "1", "Next-Router-Segment-Prefetch": "/_tree" },
  }),
  HMR: () => ({ headers: { RSC: "1", "Next-HMR-Refresh": "1" } }),
  "cabeçalhos internos": () => ({
    headers: {
      RSC: "1",
      "x-hermes-path": "/entrar",
      "x-middleware-subrequest":
        "src/middleware:src/middleware:src/middleware:src/middleware:src/middleware",
      "x-middleware-next": "1",
      "x-middleware-invoke": "1",
      "x-invoke-path": "/monorepos",
      "x-matched-path": "/monorepos",
      "x-now-route-matches": "1",
      "x-original-url": "/entrar",
      "x-rewrite-url": "/entrar",
    },
  }),
  "cookie presente mas inválido": () => ({ headers: { cookie: "hermes_session=qualquer" } }),
  "sessão vencida": () => ({ headers: { cookie: sessionCookie("ana", "ghu_ana", STALE) } }),
  "sessão de outro segredo": () => ({
    headers: { cookie: sessionCookie("ana", "ghu_ana", FORGED), RSC: "1" },
  }),
};

function sharedTests(portal: () => Portal, strict: boolean) {
  for (const [name, attack] of Object.entries(ATTACKS)) {
    it(`${name}: nenhuma rota devolve dados`, async () => {
      for (const path of [...ROUTES, ...OTHER_PATHS]) {
        const reply = await portal().send(path, attack(path));
        const where = `${name} ${path} (${reply.status})`;
        expect(reply.body.match(DATA)?.[0], where).toBeUndefined();
        expect(reply.headers["set-cookie"] ?? [], where).not.toContain("hermes_session");
        if (strict && ROUTES.includes(path) && !PUBLIC_PATHS.has(path)) {
          expect(reply.status, where).toBe(307);
          expect(reply.headers.location, where).toMatch(/\/entrar\?voltar=/);
          // O corpo do redirecionamento é só o endereço da tela de login.
          expect(reply.body, where).toMatch(/^(http:\/\/[\w.:]+)?(\/entrar\?\S*)?$/);
        }
      }
    });
  }

  it("Server Action sem sessão não dispara nada", async () => {
    const id = promoteActionId();
    for (const path of ["/monorepos/cofre/ambientes", "/entrar", "/sem-acesso", "/healthz"]) {
      const reply = await portal().send(path, actionPost(id, { monorepo: "cofre" }));
      expect(reply.body.match(DATA)?.[0], path).toBeUndefined();
      if (strict) expect([401, 405], path).toContain(reply.status);
      const direct = await portal().send(path, {
        method: "POST",
        headers: { "Next-Action": id, "Content-Type": "text/plain;charset=UTF-8" },
        body: "[]",
      });
      expect(direct.body.match(DATA)?.[0], path).toBeUndefined();
      if (strict) expect([401, 405], path).toContain(direct.status);
    }
    expect(
      portal()
        .github()
        .some((c) => c.path.includes("/dispatches")),
    ).toBe(false);
  });

  it("os dados nem são lidos do GitHub", () => {
    const reads = portal()
      .github()
      .filter((c) => /artifacts|releases|contents\/hermes\.yml/.test(c.path));
    expect(reads).toEqual([]);
  });
}

describe("sem sessão, com o middleware", () => {
  let portal: Portal;
  beforeAll(async () => {
    portal = await startPortal({ env: GITHUB_ENV, state: worldState() });
  });
  afterAll(() => portal?.stop());
  sharedTests(() => portal, true);

  it("o mesmo pedido COM sessão traz os dados (o teste enxerga o que procura)", async () => {
    const cookie = sessionCookie("ana", "ghu_ana");
    for (const path of ["/monorepos/cofre/targets", "/monorepos", "/politicas/acme/regras"]) {
      expect((await portal.send(path, { headers: { cookie } })).body, path).toMatch(DATA);
      const rsc = await portal.send(path, { headers: { cookie, RSC: "1" } });
      expect(rsc.body, path).toMatch(DATA);
    }
  });

  it("atrás de um proxy, volta para o endereço que o navegador usou", async () => {
    const headers = { host: "portal.acme.example", "x-forwarded-proto": "https" };
    const { location } = (await portal.send("/monorepos", { headers })).headers;
    expect(new URL(String(location), "https://portal.acme.example").href).toBe(
      "https://portal.acme.example/entrar?voltar=%2Fmonorepos",
    );
  });

  it("sondas e telas abertas respondem sem dados; arquivos estáticos seguem abertos", async () => {
    for (const path of ["/healthz", "/readyz", "/entrar", "/sem-acesso"]) {
      const reply = await portal.send(path);
      expect(reply.status, path).toBe(200);
      expect(reply.body.match(DATA)?.[0], path).toBeUndefined();
    }
    expect((await portal.send("/healthz")).body).toBe('{"status":"ok"}');
    expect((await portal.send("/brand/brand.css")).status).toBe(200);
  });
});

describe("sem sessão, com o middleware arrancado (segunda barreira)", () => {
  let portal: Portal;
  beforeAll(async () => {
    portal = await startPortal({ env: GITHUB_ENV, state: worldState(), withoutMiddleware: true });
  });
  afterAll(() => portal?.stop());
  sharedTests(() => portal, false);

  it("com sessão continua funcionando (o servidor está mesmo sem a primeira barreira)", async () => {
    const reply = await portal.send("/monorepos/cofre/targets", {
      headers: { cookie: sessionCookie("ana", "ghu_ana") },
    });
    expect(reply.body).toMatch(DATA);
    expect(reply.headers["content-security-policy"]).toBeUndefined();
  });
});
