/** URLs do portal num lugar só (Time → Monorepos → Targets). */
const enc = encodeURIComponent;

export const monorepoHref = (monorepo: string) => `/monorepos/${enc(monorepo)}`;
export const runHref = (monorepo: string, id: string) =>
  `${monorepoHref(monorepo)}/runs/${enc(id)}`;
export const prHref = (monorepo: string, n: number) => `${monorepoHref(monorepo)}/pr/${n}`;
export const releasesHref = (monorepo: string) => `${monorepoHref(monorepo)}/releases`;
export const targetHref = (monorepo: string, target: string) =>
  `${monorepoHref(monorepo)}/targets/${enc(target)}`;
