import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** O que o controle (input, select, textarea) recebe para ficar ligado ao rótulo, à ajuda e ao erro. */
export interface ControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

const describedBy = (id: string, help: boolean, error: boolean) =>
  [help && `${id}-ajuda`, error && `${id}-erro`].filter(Boolean).join(" ") || undefined;

function FieldError({ id, error }: { id: string; error: string }) {
  return (
    <p id={`${id}-erro`} className="field-error">
      <CircleAlert size={14} aria-hidden />
      <span>{error}</span>
    </p>
  );
}

/**
 * Campo de formulário: rótulo, ajuda e erro ligados ao controle por `aria-describedby` (o erro
 * também marca `aria-invalid`). O controle vem por função, para receber `id` e os atributos.
 */
export function Field({
  id,
  label,
  help,
  error,
  optional = false,
  className = "",
  children,
}: {
  id: string;
  label: ReactNode;
  help?: ReactNode;
  error?: string | null;
  optional?: boolean;
  className?: string;
  children: (control: ControlProps) => ReactNode;
}) {
  const control: ControlProps = {
    id,
    "aria-describedby": describedBy(id, Boolean(help), Boolean(error)),
    "aria-invalid": error ? true : undefined,
  };
  return (
    <div className={`field-group ${error ? "field-group-invalid" : ""} ${className}`.trim()}>
      <label htmlFor={id} className="field-label">
        {label}
        {optional && <span className="field-optional">opcional</span>}
      </label>
      {children(control)}
      {help && (
        <p id={`${id}-ajuda`} className="field-help">
          {help}
        </p>
      )}
      {error && <FieldError id={id} error={error} />}
    </div>
  );
}

export interface ChoiceOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
}

/**
 * Grupo de opções em cartões (rádios de verdade, dentro de `fieldset`/`legend`): setas trocam a
 * escolha e Tab sai do grupo, como em qualquer grupo de rádio.
 */
export function ChoiceGroup({
  name,
  legend,
  help,
  error,
  options,
  value,
  columns = 2,
}: {
  name: string;
  legend: ReactNode;
  help?: ReactNode;
  error?: string | null;
  options: readonly ChoiceOption[];
  value: string;
  columns?: 2 | 3 | 4;
}) {
  const id = `campo-${name}`;
  return (
    <fieldset
      id={id}
      className={`field-group choice-group ${error ? "field-group-invalid" : ""}`.trim()}
      aria-describedby={describedBy(id, Boolean(help), Boolean(error))}
    >
      <legend className="field-label">{legend}</legend>
      {help && (
        <p id={`${id}-ajuda`} className="field-help">
          {help}
        </p>
      )}
      <div className={`choice-grid choice-grid-${columns}`}>
        {options.map((option) => (
          <label key={option.value} className="choice">
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={option.value === value}
            />
            <span className="choice-body">
              <span className="choice-title">
                {option.label}
                {option.badge}
              </span>
              {option.description && <span className="choice-text">{option.description}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <FieldError id={id} error={error} />}
    </fieldset>
  );
}

/** Caixa de marcar com rótulo ao lado, ajuda e erro ligados por `aria-describedby`. */
export function CheckField({
  id,
  name,
  label,
  help,
  error,
  defaultChecked,
  className = "",
}: {
  id: string;
  name: string;
  label: ReactNode;
  help?: ReactNode;
  error?: string | null;
  defaultChecked: boolean;
  className?: string;
}) {
  return (
    <div className={`field-group ${error ? "field-group-invalid" : ""} ${className}`.trim()}>
      <label className="check" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          name={name}
          defaultChecked={defaultChecked}
          aria-describedby={describedBy(id, Boolean(help), Boolean(error))}
          aria-invalid={error ? true : undefined}
        />
        <span>{label}</span>
      </label>
      {help && (
        <p id={`${id}-ajuda`} className="field-help">
          {help}
        </p>
      )}
      {error && <FieldError id={id} error={error} />}
    </div>
  );
}
