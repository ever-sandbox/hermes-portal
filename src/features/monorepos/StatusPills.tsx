import { HeartPulse, RefreshCw } from "lucide-react";
import { Dot, StatusPill } from "@/components/ui/StatusPill";
import {
  HEALTH_LABEL,
  HEALTH_TONE,
  SYNC_LABEL,
  SYNC_TONE,
  type EnvironmentSync,
  type Health,
  type Sync,
} from "./health";

export function HealthPill({ health }: { health: Health }) {
  return (
    <StatusPill tone={HEALTH_TONE[health]} icon={HeartPulse}>
      {HEALTH_LABEL[health]}
    </StatusPill>
  );
}

export function SyncPill({ sync }: { sync: Sync }) {
  return (
    <StatusPill tone={SYNC_TONE[sync]} icon={RefreshCw}>
      {SYNC_LABEL[sync]}
    </StatusPill>
  );
}

/** dev · homolog · prod com um ponto colorido cada (rótulo completo para leitores de tela). */
export function EnvironmentDots({ environments }: { environments: EnvironmentSync[] }) {
  return (
    <ul className="env-dots" aria-label="Ambientes">
      {environments.map((env) => (
        <li key={env.name} title={`${env.name}: ${SYNC_LABEL[env.sync]}`}>
          <Dot tone={SYNC_TONE[env.sync]} />
          <span>{env.name}</span>
          <span className="visually-hidden">: {SYNC_LABEL[env.sync]}</span>
        </li>
      ))}
    </ul>
  );
}
