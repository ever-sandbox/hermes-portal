import { LruMap } from "@/lib/lru";
import { processState } from "@/lib/process-state";

/** Janela fixa por chave; memória limitada. Vale por processo (cada réplica conta a sua). */
export class RateLimiter {
  private readonly windows: LruMap<{ start: number; count: number }>;

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
    maxKeys = 10_000,
  ) {
    this.windows = new LruMap(maxKeys);
  }

  /** Conta um pedido. `0` = pode; senão, quantos segundos esperar. */
  hit(key: string): number {
    const now = this.now();
    const seen = this.windows.get(key);
    if (!seen || now - seen.start >= this.windowMs) {
      this.windows.set(key, { start: now, count: 1 });
      return 0;
    }
    seen.count += 1;
    if (seen.count <= this.limit) return 0;
    return Math.max(1, Math.ceil((seen.start + this.windowMs - now) / 1000));
  }
}

const MINUTE_MS = 60_000;
export const LOGIN_PER_ADDRESS = 20;
/** Sem proxy de confiança não há endereço confiável: o limite vale para o portal inteiro. */
export const LOGIN_TOTAL = 60;
export const DISPATCH_PER_LOGIN = 6;

/** Login e volta do login. Devolve os segundos de espera (0 = pode). */
export function limitLogin(address: string | null): number {
  if (address === null) {
    return processState("limit.login-total", () => new RateLimiter(LOGIN_TOTAL, MINUTE_MS)).hit(
      "*",
    );
  }
  return processState("limit.login", () => new RateLimiter(LOGIN_PER_ADDRESS, MINUTE_MS)).hit(
    address,
  );
}

/** Pedido de promoção, por pessoa. */
export function limitDispatch(login: string): number {
  return processState("limit.dispatch", () => new RateLimiter(DISPATCH_PER_LOGIN, MINUTE_MS)).hit(
    login.toLowerCase(),
  );
}
