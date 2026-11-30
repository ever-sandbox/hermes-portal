import { Info } from "lucide-react";

/** Aviso de degradação dos times (sem permissão, sem times, arquivo ausente). */
export function TeamsNotice({ notice }: { notice: string | null }) {
  if (!notice) return null;
  return (
    <div className="notice notice-info" role="status">
      <Info size={16} aria-hidden />
      <p>Times: {notice}</p>
    </div>
  );
}
