import "server-only";
import { LruMap } from "@/lib/lru";

/**
 * Cache em memória com validade e tamanho máximo, por processo. Dados mutáveis do GitHub
 * (overlays, PRs) ficam pouco tempo; uma falha nunca fica em cache.
 */
export class TtlCache<T> {
  private readonly entries: LruMap<{ at: number; value: Promise<T> }>;

  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
    maxEntries = 500,
  ) {
    this.entries = new LruMap(maxEntries);
  }

  get(key: string, load: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit && this.now() - hit.at < this.ttlMs) return hit.value;
    const entry = { at: this.now(), value: load() };
    this.entries.set(key, entry);
    entry.value.catch(() => {
      if (this.entries.get(key) === entry) this.entries.delete(key);
    });
    return entry.value;
  }

  delete(key: string): void {
    this.entries.delete(key);
  }
}

/** `Promise.all` com no máximo `limit` tarefas ao mesmo tempo (evita limites secundários). */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await task(items[index] as T);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
