import { readdirSync } from "node:fs";
import { join } from "node:path";
import { SECRET, type FakeState } from "./portal";

/** Mundo fictício: duas orgs, um repositório homônimo e um que só a Ana lê. */
export const MARKS = {
  "acme/loja": "marcaloja",
  "beta/loja": "marcabeta",
  "acme/cofre": "marcacofre",
} as const;

export const worldState = (): FakeState => ({
  repos: Object.keys(MARKS),
  marks: { ...MARKS, "acme/.github": "marcaorg" },
  members: { acme: ["ana", "bia"], beta: [] },
  users: {
    ghu_ana: { login: "ana", repos: ["acme/loja", "beta/loja", "acme/cofre", "acme/.github"] },
    ghu_bia: { login: "bia", repos: ["acme/loja"] },
    ghu_nada: { login: "bia", repos: [] },
    ghu_eva: { login: "eva", repos: ["acme/loja"] },
  },
  codes: {
    "code-ana": { access_token: "ghu_ana", expires_in: 28800 },
    "code-eva": { access_token: "ghu_eva", expires_in: 28800 },
    "code-oauth-app": { access_token: "gho_ana" },
  },
});

export const OAUTH_ENV = {
  HERMES_PORTAL_OAUTH_CLIENT_ID: "Iv1.teste",
  HERMES_PORTAL_OAUTH_CLIENT_SECRET: "segredo-do-app",
  HERMES_PORTAL_SESSION_SECRET: SECRET,
};

export const GITHUB_ENV = {
  HERMES_PORTAL_SOURCE: "github",
  HERMES_PORTAL_TOKEN: "servidor",
  HERMES_PORTAL_REPOS: Object.keys(MARKS).join(","),
  HERMES_PORTAL_ACCESS: "acme",
  HERMES_PORTAL_POLICIES_ENABLED: "true",
  HERMES_PORTAL_POLICIES_DIR: "fixtures/politicas",
  ...OAUTH_ENV,
};

const PARAMS: Record<string, string> = {
  "[repo]": "cofre",
  "[target]": "alvo-api",
  "[n]": "7",
  "[id]": "3",
  "[org]": "acme",
};

/** Toda rota da árvore `src/app` (novas entram sozinhas), com parâmetros que existem. */
export function appRoutes(): string[] {
  const root = join("src", "app");
  return readdirSync(root, { recursive: true, encoding: "utf-8" })
    .filter((file) => /(^|\/)(page\.tsx|route\.ts)$/.test(file))
    .map((file) => {
      const parts = file.split("/").slice(0, -1);
      // Em /politicas, [id] é a regra e [repo] o repositório auditado.
      const policies = parts[0] === "politicas";
      const special: Record<string, string> = policies
        ? { "[id]": "GOV-IAM-005", "[repo]": "estoque" }
        : {};
      return `/${parts.map((p) => special[p] ?? PARAMS[p] ?? p).join("/")}`;
    })
    .sort();
}

/** Textos que só existem nos dados (repositórios, relatórios, políticas, releases). */
export const DATA =
  /marca(loja|beta|cofre|org)|Política de uso do GitHub|POL-ACME|Poucos owners|acme\/(loja|cofre)|beta\/loja/;
