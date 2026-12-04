/**
 * Estado único por processo. O Next empacota o mesmo módulo mais de uma vez (middleware, páginas,
 * Server Actions), então variáveis de módulo não bastam para revogações, limites e caches.
 */
export function processState<T>(name: string, create: () => T): T {
  const store = globalThis as unknown as Record<symbol, T | undefined>;
  const key = Symbol.for(`hermes-portal.${name}`);
  return (store[key] ??= create());
}
