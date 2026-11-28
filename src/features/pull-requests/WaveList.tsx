import { EmptyState } from "@/components/EmptyState";

export function WaveList({ waves }: { waves: string[][] }) {
  if (waves.length === 0) return <EmptyState>Nenhuma wave: nada a executar.</EmptyState>;
  return (
    <ol>
      {waves.map((wave, index) => (
        <li key={index}>
          <span className="muted">wave {index + 1}:</span> {wave.join(", ")}
        </li>
      ))}
    </ol>
  );
}
