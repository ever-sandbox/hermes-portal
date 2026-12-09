import { SearchX } from "lucide-react";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { currentMonorepo } from "@/components/shell/nav";
import { PATH_HEADER } from "@/lib/auth/paths";
import { viewerSource } from "@/lib/data";

/** Repositório da URL que a fonte não conhece (ou `null`: a URL não é de repositório, ou ele existe). */
async function missingRepo(): Promise<string | null> {
  const path = ((await headers()).get(PATH_HEADER) ?? "/").split("?")[0] ?? "/";
  const repo = currentMonorepo(path);
  if (!repo) return null;
  try {
    const known = await (await viewerSource()).listMonorepos();
    return known.some((m) => m.name === repo) ? null : repo;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

export default async function NotFound() {
  const repo = await missingRepo();
  return (
    // `data-sem-repo`: a barra lateral esconde as seções de um repositório que não existe.
    <div className="state-page" data-sem-repo={repo ? "" : undefined}>
      <span className="empty-icon" aria-hidden>
        <SearchX size={24} />
      </span>
      {repo ? (
        <>
          <h1>
            Não achamos <span className="mono">{repo}</span>
          </h1>
          <p className="muted">
            Pode estar escrito diferente ou sua conta não ter leitura nele no GitHub. Se precisar de
            acesso, peça ao time dono do repositório.
          </p>
        </>
      ) : (
        <>
          <h1>Não achamos esta página</h1>
          <p className="muted">
            A execução, o PR ou o target pode estar escrito diferente, ou sua conta pode não ter
            leitura no repositório. Se precisar de acesso, peça ao time dono do repositório.
          </p>
        </>
      )}
      <ButtonLink href="/monorepos" variant="primary">
        Ver todos os repositórios
      </ButtonLink>
    </div>
  );
}
