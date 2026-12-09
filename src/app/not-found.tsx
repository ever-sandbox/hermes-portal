import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="state-page">
      <span className="empty-icon" aria-hidden>
        <SearchX size={24} />
      </span>
      <h1>Não achamos esta página</h1>
      <p className="muted">
        O repositório, a execução ou o PR pode estar escrito diferente, ou sua conta pode não ter
        leitura nele no GitHub. Se precisar de acesso, peça ao time dono do repositório.
      </p>
      <ButtonLink href="/monorepos" variant="primary">
        Ver todos os repositórios
      </ButtonLink>
    </div>
  );
}
