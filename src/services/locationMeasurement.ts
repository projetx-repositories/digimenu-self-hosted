// These limits match authorize_table_session_by_location in Supabase. Keep a
// safety margin for the request between the browser measurement and the RPC.
export const MAX_LOCATION_ACCURACY_METERS = 100;
const MAX_CLIENT_POSITION_AGE_MS = 20_000;
const DEFAULT_WAIT_MS = 25_000;

export class LocationMeasurementError extends Error {}

export class LocationPermissionDeniedError extends LocationMeasurementError {
  name = "LocationPermissionDeniedError";
}

interface LocationOptions {
  maxWaitMs?: number;
  onProgress?: (accuracyMeters: number) => void;
  signal?: AbortSignal;
  // After a perimeter rejection, checking the same point again cannot help.
  rejectedFix?: GeolocationPosition;
}

export function getPreciseLocation(
  geolocation: Geolocation,
  { maxWaitMs = DEFAULT_WAIT_MS, onProgress, signal, rejectedFix }: LocationOptions = {},
): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    let watchId: number | null = null;
    let settled = false;
    let bestAccuracy: number | null = null;
    let sawStalePosition = false;
    let locationUnavailable = false;
    const timer = window.setTimeout(() => {
      const detail = bestAccuracy === null
        ? sawStalePosition
          ? "Votre appareil indique une ancienne position. Relancez la localisation."
          : locationUnavailable
            ? "Activez la localisation du téléphone dans ses réglages."
          : "Position introuvable. Activez la localisation et réessayez."
        : `Position à ${Math.ceil(bestAccuracy)} m près (maximum ${MAX_LOCATION_ACCURACY_METERS} m). Activez la position précise.`;
      finish(new LocationMeasurementError(rejectedFix
        ? `GPS hors zone (à ${Math.ceil(rejectedFix.coords.accuracy)} m près). Activez la position précise.`
        : detail));
    }, maxWaitMs);

    const onAbort = () => finish(new DOMException("Vérification interrompue", "AbortError"));
    const finish = (result: GeolocationPosition | Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (watchId !== null) geolocation.clearWatch(watchId);
      if (result instanceof Error) reject(result);
      else resolve(result);
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });

    try {
      watchId = geolocation.watchPosition(
        (position) => {
          if (settled) return;
          const age = Date.now() - position.timestamp;
          const accuracy = position.coords.accuracy;
          if (age < -5_000 || age > MAX_CLIENT_POSITION_AGE_MS) {
            sawStalePosition = true;
            return;
          }
          if (!Number.isFinite(accuracy) || accuracy < 0) return;
          if (rejectedFix && (position.timestamp <= rejectedFix.timestamp ||
            (position.coords.latitude === rejectedFix.coords.latitude && position.coords.longitude === rejectedFix.coords.longitude))) return;
          if (accuracy <= MAX_LOCATION_ACCURACY_METERS) {
            finish(position);
            return;
          }
          if (bestAccuracy === null || accuracy < bestAccuracy) {
            bestAccuracy = accuracy;
            onProgress?.(accuracy);
          }
        },
        (failure) => {
          if (failure.code === 1) {
            finish(new LocationPermissionDeniedError("Autorisez la localisation pour ce site."));
          }
          if (failure.code === 2) locationUnavailable = true;
          // A temporary GPS timeout or unavailable fix can recover while
          // watchPosition continues to look for a new measurement.
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 },
      );
      if (settled) geolocation.clearWatch(watchId);
    } catch {
      finish(new LocationMeasurementError("La localisation est indisponible sur cet appareil."));
    }
  });
}
