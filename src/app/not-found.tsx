import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="state-page">
      <span className="empty-icon" aria-hidden>
        <SearchX size={24} />
      </span>
      <h1>Não encontrado</h1>
      <p className="muted">Não há relatório do Hermes para este endereço.</p>
      <ButtonLink href="/monorepos" variant="primary">
        Voltar aos monorepos
      </ButtonLink>
    </div>
  );
}
