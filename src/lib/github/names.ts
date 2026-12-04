/**
 * Nome de cada monorepo na URL. Normalmente o do repositório; se orgs diferentes têm repositórios
 * homônimos, `<org>~<repo>` para todos eles (`~` não existe em nome de org nem de repositório).
 */
export function monorepoNames(repos: readonly string[]): Map<string, string> {
  const short = (repo: string) => repo.split("/")[1] ?? repo;
  const count = new Map<string, number>();
  for (const repo of repos) {
    const key = short(repo).toLowerCase();
    count.set(key, (count.get(key) ?? 0) + 1);
  }
  return new Map(
    repos.map((repo) => {
      const alone = count.get(short(repo).toLowerCase()) === 1;
      return [repo, alone ? short(repo) : repo.replace("/", "~")];
    }),
  );
}
