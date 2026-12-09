/**
 * GitHub de mentira para os testes do app compilado: carregado com `node --require` antes do
 * Next, troca o `fetch` global. Nada aqui entra no build nem existe em produção.
 *
 * FAKE_GITHUB_STATE: JSON relido a cada pedido (quem é membro, o que cada token lê).
 * FAKE_GITHUB_LOG: uma linha JSON por pedido recebido.
 */
const { appendFileSync, readFileSync } = require("node:fs");
const { strToU8, zipSync } = require("fflate");

const state = () => JSON.parse(readFileSync(process.env.FAKE_GITHUB_STATE, "utf-8"));
const template = JSON.parse(readFileSync("fixtures/estoque/runs/7001.json", "utf-8"));

const json = (status, data, headers = {}) =>
  new Response(status === 204 ? null : JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
const missing = () => json(404, { message: "Not Found" });
const bearer = (headers) => (headers.get("authorization") ?? "").replace(/^(token|bearer) /i, "");
const runId = (repo) => state().repos.indexOf(repo) + 1;

/** Relatório com uma marca própria do repositório em todo lugar que a interface mostra. */
function reportZip(repo) {
  const mark = state().marks[repo];
  const report = JSON.parse(JSON.stringify(template).replaceAll("estoque-api", "alvo-api"));
  for (const target of report.plan.targets) {
    target.reasons = [`${mark} mudou`];
    target.path = `apps/${mark}`;
  }
  return zipSync({ "hermes-report.json": strToU8(JSON.stringify(report)) });
}

/** Pedidos de repositório (issues `hermes-novo-repo` do `.github`), um em cada estado. */
function requestIssue(mark, number, labels, state = "open", nome = `${mark}-${number}`) {
  const spec = { tipo: "monorepo", nome, produto: mark, pedido_por: "bia", alvos: [] };
  return {
    number,
    title: `hermes: criar ${nome}`,
    state,
    html_url: `https://github.com/acme/.github/issues/${number}`,
    user: { login: "hermes-bot" },
    labels: ["hermes-novo-repo", ...labels].map((name) => ({ name })),
    created_at: "2026-12-01T10:00:00Z",
    closed_at: state === "closed" ? "2026-12-01T12:00:00Z" : null,
    body: `pedido\n\`\`\`json\n${JSON.stringify(spec)}\n\`\`\`\n`,
  };
}

const requestIssues = (mark) => [
  requestIssue(mark, 3, []),
  requestIssue(mark, 4, ["aprovado", "criando"]),
  requestIssue(mark, 5, ["aprovado", "pronto"], "closed"),
  requestIssue(mark, 6, ["recusado"], "closed"),
  requestIssue(mark, 8, [], "open", "fin-pagamentos-existente"),
];

const requestEvents = () => [
  {
    event: "labeled",
    label: { name: "aprovado" },
    actor: { login: "carla" },
    created_at: "2026-12-01T11:00:00Z",
  },
];

const zipReply = (body) => new Response(body, { headers: { "content-type": "application/zip" } });
const hermesOrg = "version: 1\nadministradores: [ana]\n";

/** Primeiro caminho que casar responde; o resto é 404. */
const REPO_ROUTES = [
  [
    /^\/actions\/artifacts\?.*name=hermes-report/,
    ({ id }) => json(200, { total_count: 1, artifacts: [artifact(id)] }),
  ],
  [/^\/actions\/artifacts\?/, () => json(200, { total_count: 0, artifacts: [] })],
  [/^\/actions\/artifacts\/\d+\/zip/, ({ repo }) => zipReply(reportZip(repo))],
  [
    /^\/actions\/runs\/\d+$/,
    ({ id, mark }) =>
      json(200, { id, head_branch: `${mark}-branch`, pull_requests: [{ number: 7 }] }),
  ],
  [/^\/actions\/workflows\//, () => json(200, { state: "active" })],
  [/^\/contents\/hermes\.yml/, () => new Response(hermesYml())],
  [/^\/contents\/hermes-org\.yml/, () => new Response(hermesOrg)],
  [/^\/git\/trees\//, () => json(200, { tree: [] })],
  [/^\/issues\?/, ({ mark }) => json(200, requestIssues(mark))],
  [/^\/issues\/\d+\/events/, () => json(200, requestEvents())],
  [
    /^\/issues\/\d+$/,
    ({ mark, rest }) => {
      const found = requestIssues(mark).find((i) => `/issues/${i.number}` === rest);
      return found ? json(200, found) : missing();
    },
  ],
  [/^\/pulls\?/, () => json(200, [])],
  [/^\/releases/, ({ mark }) => json(200, [release(mark)])],
];

const artifact = (id) => ({ id, expired: false, size_in_bytes: 1000, workflow_run: { id } });
const release = (mark) => ({
  tag_name: `${mark}-v1`,
  name: `${mark}-v1`,
  published_at: null,
  prerelease: false,
  draft: false,
  html_url: "https://x",
});

function repoRead(repo, rest) {
  const route = REPO_ROUTES.find(([pattern]) => pattern.test(rest));
  return route ? route[1]({ repo, rest, id: runId(repo), mark: state().marks[repo] }) : missing();
}

const hermesYml = () => readFileSync("fixtures/estoque/hermes.yml", "utf-8");

/** Issue de pedido de repositório (`POST .../issues`), com o token de quem pediu. */
function userIssue(user, method, path) {
  const match = /^\/repos\/([^/]+\/[^/]+)\/issues$/.exec(path);
  if (!match || method !== "POST") return null;
  if (!user.repos.includes(match[1])) return missing();
  return json(201, { number: 4242, html_url: `https://github.com/${match[1]}/issues/4242` });
}

/** Disparo (`POST .../dispatches`) e a lista de execuções, com o token de quem clicou. */
function userActions(user, method, path) {
  const match = /^\/repos\/([^/]+\/[^/]+)\/actions\/workflows\/[^/]+\/(dispatches|runs)/.exec(path);
  if (!match) return null;
  if (!user.repos.includes(match[1])) return missing();
  if (match[2] === "dispatches") return method === "POST" ? json(204, null) : missing();
  return json(200, { total_count: 1, workflow_runs: [{ id: 4242, actor: { login: user.login } }] });
}

function userRead(token, user, path, method) {
  if (path === "/user") return json(200, { login: user.login, avatar_url: "https://a.example/x" });
  const action = userIssue(user, method, path) ?? userActions(user, method, path);
  if (action) return action;
  const repo = /^\/repos\/([^/]+\/[^/?]+)$/.exec(path)?.[1];
  if (!repo) return missing();
  if (user.status) return json(user.status, { message: "recusado" });
  return user.repos.includes(repo) ? json(200, { full_name: repo }) : missing();
}

function serverRead(path) {
  const membership = /^\/orgs\/([^/]+)\/memberships\/([^/]+)$/.exec(path);
  if (membership) {
    if (state().membershipDown) return json(502, { message: "fora" });
    const members = state().members[membership[1]] ?? [];
    return members.includes(membership[2]) ? json(200, { state: "active" }) : missing();
  }
  if (path.startsWith("/rate_limit")) return json(200, { resources: {}, rate: {} });
  const repo = /^\/repos\/([^/]+\/[^/?]+)(\/.*)$/.exec(path);
  return repo && state().marks[repo[1]] ? repoRead(repo[1], repo[2]) : missing();
}

function answer(url, init) {
  const headers = new Headers(init.headers);
  const path = url.pathname + url.search;
  if (url.hostname === "github.com") {
    const code = JSON.parse(init.body).code;
    return json(200, state().codes[code] ?? { error: "bad_verification_code" });
  }
  if (path.startsWith("/applications/")) return json(204, null);
  const token = bearer(headers);
  if (token === "servidor") return serverRead(path);
  const user = state().users[token];
  return user
    ? userRead(token, user, path, init.method ?? "GET")
    : json(401, { message: "Bad credentials" });
}

const original = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : (input.url ?? String(input)));
  if (url.hostname !== "github.com" && url.hostname !== "api.github.com") {
    return original(input, init);
  }
  const method = init.method ?? "GET";
  const auth = bearer(new Headers(init.headers));
  const line = { method, path: url.pathname + url.search, auth, body: String(init.body ?? "") };
  appendFileSync(process.env.FAKE_GITHUB_LOG, `${JSON.stringify(line)}\n`);
  return answer(url, init);
};
