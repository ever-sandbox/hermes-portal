import { BookOpen } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { METRICS_GLOSSARY } from "./derive";

/** Uma linha por número: o que ele mede e se maior ou menor é melhor. */
export function MetricsGlossary() {
  return (
    <Panel
      title="O que cada número quer dizer"
      icon={<BookOpen size={16} aria-hidden />}
      hint="Calculado pelo Hermes a cada push na main, sobre os últimos 30 dias. — = não se sabe (nunca é zero)."
    >
      <ul className="item-list">
        {Object.entries(METRICS_GLOSSARY).map(([key, text]) => (
          <li key={key}>{text}</li>
        ))}
      </ul>
    </Panel>
  );
}
