import { spawn, type ChildProcess } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { rmSync } from "node:fs";
import { request } from "node:http";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { SESSION_COOKIE, seal, sessionKey } from "@/lib/auth/session";

/** Sobe o app COMPILADO (`npm run build` antes) numa porta livre, com um GitHub de mentira. */

export const SECRET = "segredo-de-teste-".repeat(3);
export const ROOT = resolve(".");
const START_TIMEOUT_MS = 60_000;

export interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

export interface FakeState {
  repos: string[];
  marks: Record<string, string>;
  members: Record<string, string[]>;
  membershipDown?: boolean;
  users: Record<string, { login: string; repos: string[]; status?: number }>;
  codes: Record<string, unknown>;
}

export interface Portal {
  port: number;
  logs: () => string;
  github: () => Array<{ method: string; path: string; auth: string; body: string }>;
  setState: (state: FakeState) => void;
  send: (path: string, options?: SendOptions) => Promise<Reply>;
  stop: () => Promise<void>;
}

export interface SendOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Buffer;
}

/** Porta livre, nunca a 3150 (pode ter um portal de verdade nela). */
async function freePort(): Promise<number> {
  for (;;) {
    const port = await new Promise<number>((done) => {
      const server = createServer().listen(0, "127.0.0.1", () => {
        const { port: free } = server.address() as AddressInfo;
        server.close(() => done(free));
      });
    });
    if (port !== 3150) return port;
  }
}

/** Pedido cru: o caminho vai como está (o `fetch` normalizaria `..` e `%2e`). */
function send(port: number, path: string, options: SendOptions = {}): Promise<Reply> {
  return new Promise((done, fail) => {
    const { method = "GET", headers = {}, body } = options;
    const req = request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("error", fail);
      res.on("end", () =>
        done({
          status: res.statusCode ?? 0,
          headers: res.headers,
          body: Buffer.concat(chunks).toString("utf-8"),
        }),
      );
    });
    req.on("error", fail);
    req.end(body);
  });
}

/** Só o ambiente do teste: nada de `.env.local` nem de variáveis HERMES_* de quem roda. */
function cleanEnv(extra: Record<string, string>): NodeJS.ProcessEnv {
  const { PATH, HOME } = process.env;
  return { PATH, HOME, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", ...extra };
}

/** Cópia do build num diretório próprio, para um `.env.local` do repositório não interferir. */
function buildCopy(withoutMiddleware: boolean): string {
  if (!existsSync(join(ROOT, ".next", "BUILD_ID"))) throw new Error("rode npm run build antes");
  const dir = mkdtempSync(join(tmpdir(), "hermes-portal-e2e-"));
  cpSync(join(ROOT, ".next"), join(dir, ".next"), {
    recursive: true,
    filter: (from) => !from.startsWith(join(ROOT, ".next", "cache")),
  });
  for (const name of ["node_modules", "public", "fixtures", "contracts", "package.json"]) {
    if (existsSync(join(ROOT, name))) symlinkSync(join(ROOT, name), join(dir, name));
  }
  cpSync(join(ROOT, "next.config.ts"), join(dir, "next.config.ts"));
  if (withoutMiddleware) {
    const manifest = join(dir, ".next", "server", "functions-config-manifest.json");
    const config = JSON.parse(readFileSync(manifest, "utf-8")) as {
      functions: Record<string, unknown>;
    };
    if (!config.functions["/_middleware"]) throw new Error("middleware não está no build");
    delete config.functions["/_middleware"];
    writeFileSync(manifest, JSON.stringify(config));
  }
  return dir;
}

export interface StartOptions {
  env: Record<string, string>;
  state?: FakeState;
  /** Tira o middleware do build, para provar que a camada de dados fecha sozinha. */
  withoutMiddleware?: boolean;
}

interface Launched {
  child: ChildProcess;
  dir: string;
  port: number;
  logs: () => string;
}

async function launch({ env, state, withoutMiddleware = false }: StartOptions): Promise<Launched> {
  const dir = buildCopy(withoutMiddleware);
  const port = await freePort();
  writeFileSync(join(dir, "state.json"), JSON.stringify(state ?? {}));
  writeFileSync(join(dir, "github.log"), "");
  const args = [
    "--require",
    join(ROOT, "tests/e2e/fake-github.cjs"),
    join(ROOT, "node_modules/next/dist/bin/next"),
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ];
  const child = spawn(process.execPath, args, {
    cwd: dir,
    env: cleanEnv({
      FAKE_GITHUB_STATE: join(dir, "state.json"),
      FAKE_GITHUB_LOG: join(dir, "github.log"),
      ...env,
    }),
  });
  let output = "";
  child.stdout?.on("data", (chunk) => (output += chunk));
  child.stderr?.on("data", (chunk) => (output += chunk));
  return { child, dir, port, logs: () => output };
}

async function kill({ child, dir }: Launched): Promise<void> {
  if (child.exitCode === null) {
    const exited = new Promise((done) => child.once("exit", done));
    child.kill("SIGKILL");
    await exited;
  }
  rmSync(dir, { recursive: true, force: true });
}

export async function startPortal(options: StartOptions): Promise<Portal> {
  const launched = await launch(options);
  const { child, dir, port, logs } = launched;
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    const alive = await send(port, "/healthz").catch(() => null);
    if (alive) break;
    if (child.exitCode !== null || Date.now() > deadline) {
      await kill(launched);
      throw new Error(`portal não subiu: ${logs()}`);
    }
    await new Promise((done) => setTimeout(done, 150));
  }
  return {
    port,
    logs,
    github: () =>
      readFileSync(join(dir, "github.log"), "utf-8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line)),
    setState: (state) => writeFileSync(join(dir, "state.json"), JSON.stringify(state)),
    send: (path, request_) => send(port, path, request_),
    stop: () => kill(launched),
  };
}

/** Tenta subir com configuração ruim: código de saída e log (ou `null` se ficou de pé). */
export async function startAndExpectExit(
  env: Record<string, string>,
): Promise<{ code: number | null; logs: string; answered: boolean }> {
  const launched = await launch({ env });
  const deadline = Date.now() + 20_000;
  let answered = false;
  while (launched.child.exitCode === null && Date.now() < deadline) {
    answered ||= (await send(launched.port, "/monorepos").catch(() => null))?.status === 200;
    await new Promise((done) => setTimeout(done, 100));
  }
  const result = { code: launched.child.exitCode, logs: launched.logs(), answered };
  await kill(launched);
  return result;
}

export function sessionCookie(
  login: string,
  token: string,
  options: { secret?: string; expiresIn?: number } = {},
): string {
  const exp = Math.floor(Date.now() / 1000) + (options.expiresIn ?? 600);
  const key = sessionKey(options.secret ?? SECRET, "session");
  return `${SESSION_COOKIE}=${seal({ login, token, exp }, key)}`;
}
