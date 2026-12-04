import "server-only";
import { Octokit } from "@octokit/rest";
import { processState } from "@/lib/process-state";

/** Fila de acesso ao GitHub: poucos pedidos ao mesmo tempo e fila com tamanho máximo. */
export class Semaphore {
  private active = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(
    private readonly limit: number,
    private readonly maxWaiting: number,
  ) {}

  async run<T>(task: () => Promise<T> | T): Promise<T> {
    if (this.active >= this.limit) {
      if (this.waiting.length >= this.maxWaiting) {
        throw new Error("muitos pedidos ao GitHub ao mesmo tempo; tente de novo em instantes");
      }
      // Quem libera passa a vaga adiante, sem decrementar.
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    } else {
      this.active += 1;
    }
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active -= 1;
    }
  }
}

const REQUEST_TIMEOUT_MS = 30_000;
/** Leitura (token do servidor) e conferência de acesso (token da pessoa) não disputam vagas. */
const LIMITS = { read: { limit: 10, waiting: 2000 }, user: { limit: 10, waiting: 1000 } } as const;

const queue = (kind: keyof typeof LIMITS) =>
  processState(`github.${kind}`, () => new Semaphore(LIMITS[kind].limit, LIMITS[kind].waiting));

/** Sem o log do Octokit: um 404 aqui é resposta esperada, e quem chama registra o que importa. */
const quiet = () => {};
const QUIET = { debug: quiet, info: quiet, warn: quiet, error: quiet };

/** Cliente do GitHub com limite de concorrência e de tempo por processo. */
export function githubClient(token: string, kind: keyof typeof LIMITS): Octokit {
  const octokit = new Octokit({ auth: token, userAgent: "hermes-portal", log: QUIET });
  octokit.hook.wrap("request", (request, options) =>
    queue(kind).run(() =>
      request({
        ...options,
        request: { ...options.request, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
      }),
    ),
  );
  return octokit;
}
