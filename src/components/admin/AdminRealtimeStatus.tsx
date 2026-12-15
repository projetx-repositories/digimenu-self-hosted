import { CircleAlert, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AdminRealtimeConnectionState } from "@/features/admin-realtime";

interface AdminRealtimeStatusProps {
  state: AdminRealtimeConnectionState;
}

const labels: Record<AdminRealtimeConnectionState, string> = {
  connecting: "Connexion aux mises à jour…",
  live: "En direct",
  degraded: "Mises à jour indisponibles",
};

export default function AdminRealtimeStatus({ state }: AdminRealtimeStatusProps) {
  const Icon = state === "degraded" ? CircleAlert : Radio;
  const color = state === "live"
    ? "text-emerald-700"
    : state === "degraded"
      ? "text-amber-700"
      : "text-slate-500";

  const statusLabel = (
    <p
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${color}`}
    >
      <Icon className={`h-3.5 w-3.5 ${state === "connecting" ? "motion-safe:animate-pulse" : ""}`} aria-hidden="true" />
      {labels[state]}
    </p>
  );

  if (state !== "degraded") return statusLabel;

  return (
    <div className="flex items-center gap-2">
      {statusLabel}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 rounded-md px-2 text-xs text-primary hover:bg-primary/10 hover:text-primary"
        onClick={() => window.location.reload()}
      >
        Actualiser
      </Button>
    </div>
  );
}
