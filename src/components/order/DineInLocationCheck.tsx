import { useCallback, useEffect, useRef, useState } from "react";
import { Check, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authorizeByLocation, getLocationAuthorization, OutsideDineInAreaError } from "@/services/dineInLocationService";
import { getPreciseLocation, LocationMeasurementError, LocationPermissionDeniedError, MAX_LOCATION_ACCURACY_METERS, TARGET_LOCATION_ACCURACY_METERS } from "@/services/locationMeasurement";

interface Props {
  tableId: string;
  clientId: string | null;
  onAuthorizedChange: (authorized: boolean) => void;
}

export default function DineInLocationCheck({ tableId, clientId, onAuthorizedChange }: Props) {
  const [status, setStatus] = useState<"checking" | "needed" | "verifying" | "authorized">("checking");
  const [error, setError] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [refining, setRefining] = useState(false);
  const [permissionState, setPermissionState] = useState<PermissionState | "unknown">("unknown");
  const verificationRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    let permissionStatus: PermissionStatus | null = null;
    const onPermissionChange = () => {
      if (active && permissionStatus) setPermissionState(permissionStatus.state);
    };
    const refreshPermission = async () => {
      if (!navigator.permissions?.query) return;
      try {
        const nextStatus = await navigator.permissions.query({ name: "geolocation" });
        if (!active) return;
        permissionStatus?.removeEventListener?.("change", onPermissionChange);
        permissionStatus = nextStatus;
        setPermissionState(nextStatus.state);
        nextStatus.addEventListener?.("change", onPermissionChange);
      } catch {
        // Some mobile browsers do not implement the Permissions API.
        // The button still calls Geolocation and opens the native prompt.
      }
    };
    const onVisibilityChange = () => {
      if (!document.hidden) void refreshPermission();
    };
    void refreshPermission();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      permissionStatus?.removeEventListener?.("change", onPermissionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const cleanup = () => {
      active = false;
      verificationRef.current?.abort();
      verificationRef.current = null;
    };
    onAuthorizedChange(false);
    setStatus("checking");
    setExpiresAt(null);
    setError(null);
    if (!clientId) return cleanup;
    void getLocationAuthorization(tableId).then((authorization) => {
      if (!active) return;
      const valid = Boolean(authorization);
      setStatus(valid ? "authorized" : "needed");
      setExpiresAt(authorization?.expiresAt ?? null);
      onAuthorizedChange(valid);
    }).catch(() => {
      if (!active) return;
      setStatus("needed");
      setError("Vérifiez à nouveau votre position.");
    });
    return cleanup;
  }, [tableId, clientId, onAuthorizedChange]);

  useEffect(() => {
    if (!expiresAt) return;
    const delay = new Date(expiresAt).getTime() - Date.now();
    if (delay <= 0) {
      setStatus("needed");
      onAuthorizedChange(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStatus("needed");
      onAuthorizedChange(false);
    }, Math.min(delay, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [expiresAt, onAuthorizedChange]);

  const verify = useCallback(async () => {
    if (verificationRef.current) return;
    if (window.isSecureContext === false) {
      setError("Ouvrez le lien sécurisé du restaurant pour vous localiser.");
      return;
    }
    if (!navigator.geolocation) {
      setError("Ouvrez le menu dans un navigateur qui permet la localisation.");
      return;
    }
    const controller = new AbortController();
    verificationRef.current = controller;
    setStatus("verifying");
    setError(null);
    setAccuracy(null);
    setRefining(false);
    try {
      const position = await getPreciseLocation(navigator.geolocation, {
        signal: controller.signal,
        targetAccuracyMeters: TARGET_LOCATION_ACCURACY_METERS,
        onProgress: (metres) => { if (!controller.signal.aborted) setAccuracy(metres); },
      });
      if (controller.signal.aborted) return;
      setPermissionState("granted");
      const authorization = await authorizeByLocation(tableId, position).catch(async (error: unknown) => {
        if (controller.signal.aborted || !(error instanceof OutsideDineInAreaError)) throw error;
        setRefining(true);
        setAccuracy(position.coords.accuracy);
        const nextPosition = await getPreciseLocation(navigator.geolocation, {
          signal: controller.signal,
          targetAccuracyMeters: TARGET_LOCATION_ACCURACY_METERS,
          rejectedFix: position,
          allowSameCoordinateRefinement: true,
          maxWaitMs: 15_000,
        });
        if (controller.signal.aborted) throw error;
        return authorizeByLocation(tableId, nextPosition);
      });
      if (controller.signal.aborted) return;
      setExpiresAt(authorization.expiresAt);
      setStatus("authorized");
      onAuthorizedChange(true);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (cause instanceof LocationPermissionDeniedError) setPermissionState("denied");
      setStatus("needed");
      if (cause instanceof LocationPermissionDeniedError) setError(null);
      else if (cause instanceof LocationMeasurementError || cause instanceof OutsideDineInAreaError) setError(cause.message);
      else if (cause instanceof Error && cause.message.includes("Position trop ancienne")) setError("Activez la position précise et réessayez.");
      else if (cause instanceof Error && cause.message.includes("indisponible pour cette table")) setError("Commande sur place indisponible. Demandez à l’équipe.");
      else setError("Position non vérifiée. Réessayez.");
      onAuthorizedChange(false);
    } finally {
      if (verificationRef.current === controller) verificationRef.current = null;
    }
  }, [tableId, onAuthorizedChange]);

  return (
    <section aria-labelledby="dine-in-location-title" className="rounded-xl border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-4">
      <div className="flex items-start gap-3">
        <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--client-accent)]" aria-hidden="true" />
        <div className="min-w-0">
          <h3 id="dine-in-location-title" className="font-medium text-[var(--client-heading)]">Confirmer votre présence</h3>
          <p className="mt-1 text-sm leading-5 text-[var(--client-muted)]">Autorisez votre position pour commander sur place. Elle n’est pas enregistrée.</p>
        </div>
      </div>
      {status === "authorized" ? (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm font-medium text-[var(--client-accent)]">
          <Check className="h-4 w-4" aria-hidden="true" /> Présence vérifiée.
        </p>
      ) : (
        <div className="mt-4 space-y-2">
          {permissionState === "denied" && (
            <div className="rounded-lg border border-[var(--client-border)] bg-[var(--client-surface)] p-3 text-sm text-[var(--client-text)]">
              <p className="font-medium">Position bloquée</p>
              <p className="mt-1 leading-5">Autorisez-la pour ce site dans les réglages du navigateur.</p>
            </div>
          )}
          <Button type="button" onClick={verify} disabled={!clientId || status === "checking" || status === "verifying"}
            className="min-h-11 w-full bg-[var(--client-accent)] text-[var(--client-on-accent)]">
            {status === "verifying" ? "Vérification…" : permissionState === "denied" ? "Réessayer" : permissionState === "granted" ? "Vérifier ma position" : "Autoriser ma position"}
          </Button>
          {status === "checking" && <p className="text-sm text-[var(--client-muted)]">Vérification de votre accès…</p>}
          {status === "verifying" && accuracy !== null && (
            <p role="status" className="text-sm text-[var(--client-muted)]">
              {refining
                ? "Nouvelle mesure GPS en cours…"
                : `Précision GPS actuelle : ±${Math.ceil(accuracy)} m. Recherche jusqu'à ±${TARGET_LOCATION_ACCURACY_METERS} m (maximum accepté : ${MAX_LOCATION_ACCURACY_METERS} m).`}
            </p>
          )}
          {error && <p role="alert" className="text-sm text-[var(--client-text)]">{error}</p>}
        </div>
      )}
    </section>
  );
}
