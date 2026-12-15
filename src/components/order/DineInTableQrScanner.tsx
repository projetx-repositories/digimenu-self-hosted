import { type FormEvent, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { logger } from "@/utils/logger";

interface DineInTableQrScannerProps {
  isResolving: boolean;
  error: string | null;
  onTableDetected: (tableId: string) => void;
  onCancel: () => void;
}

type QrReaderConstructor = typeof import("@zxing/browser").BrowserQRCodeReader;

function extractTableId(value: string): string | null {
  const raw = value.trim();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(raw)) {
    return raw;
  }

  try {
    const parsed = new URL(raw, window.location.origin);
    const tableId = parsed.searchParams.get("table")?.trim() ?? "";
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tableId)
      ? tableId
      : null;
  } catch {
    return null;
  }
}

export default function DineInTableQrScanner({ isResolving, error, onTableDetected, onCancel }: DineInTableQrScannerProps) {
  const [value, setValue] = useState("");
  const [cameraState, setCameraState] = useState<"off" | "starting" | "scanning">("off");
  const [ReaderConstructor, setReaderConstructor] = useState<QrReaderConstructor | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const cameraGeneration = useRef(0);

  const stopCamera = () => {
    cameraGeneration.current += 1;
    controlsRef.current?.stop();
    controlsRef.current = null;
    const stream = videoRef.current?.srcObject;
    if (stream instanceof MediaStream) stream.getTracks().forEach((track) => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraState("off");
  };

  useEffect(() => () => {
    controlsRef.current?.stop();
    const stream = videoRef.current?.srcObject;
    if (stream instanceof MediaStream) stream.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    let active = true;
    void import("@zxing/browser").then(({ BrowserQRCodeReader }) => {
      if (active) setReaderConstructor(() => BrowserQRCodeReader);
    }).catch((error: unknown) => {
      if (!active) return;
      logger.warn("Impossible de charger le lecteur QR de table", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      setScanError("Le lecteur QR n’a pas pu démarrer. Collez le lien du QR de table.");
    });
    return () => { active = false; };
  }, []);

  const acceptValue = (rawValue: string) => {
    const tableId = extractTableId(rawValue);
    if (!tableId) {
      setScanError("Ce QR ne correspond pas à une table Digimenu. Scannez le QR de table fourni par le restaurant.");
      return;
    }
    stopCamera();
    setScanError(null);
    onTableDetected(tableId);
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError(window.isSecureContext
        ? "La caméra n’est pas disponible sur cet appareil. Vous pouvez coller le lien du QR ci-dessous."
        : "La caméra nécessite une page sécurisée en HTTPS. Ouvrez le lien sécurisé ou collez le lien du QR ci-dessous.");
      return;
    }
    const generation = ++cameraGeneration.current;
    setScanError(null);
    setCameraState("starting");
    try {
      if (!ReaderConstructor) {
        setCameraState("off");
        setScanError("Le lecteur QR se prépare. Réessayez dans un instant ou collez le lien du QR.");
        return;
      }
      if (!videoRef.current) {
        setCameraState("off");
        return;
      }
      const reader = new ReaderConstructor();
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: "environment" } },
        videoRef.current,
        (result, _scanError, scanControls) => {
        if (!result) return;
        if (generation !== cameraGeneration.current) return;
        scanControls.stop();
        acceptValue(result.getText());
        },
      );
      if (generation !== cameraGeneration.current) {
        controls.stop();
        return;
      }
      controlsRef.current = controls;
      setCameraState("scanning");
    } catch (error) {
      if (generation !== cameraGeneration.current) return;
      stopCamera();
      const errorName = error instanceof Error ? error.name : "UnknownError";
      logger.warn("Impossible d’ouvrir la caméra pour scanner le QR de table", { errorName });
      if (errorName === "NotAllowedError" || errorName === "PermissionDeniedError") {
        setScanError("Autorisez l’accès à la caméra dans votre navigateur, puis réessayez. Vous pouvez aussi coller le lien du QR.");
      } else if (errorName === "NotFoundError" || errorName === "DevicesNotFoundError") {
        setScanError("Aucune caméra n’a été détectée sur cet appareil. Collez le lien du QR de table.");
      } else if (errorName === "NotReadableError" || errorName === "TrackStartError") {
        setScanError("La caméra est déjà utilisée par une autre application. Fermez-la, puis réessayez.");
      } else {
        setScanError("Impossible d’ouvrir la caméra. Vérifiez les autorisations ou collez le lien du QR.");
      }
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    acceptValue(value);
  };

  return (
    <section aria-labelledby="dine-in-table-qr-title" className="space-y-4 rounded-xl border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-4">
      <div className="flex items-start gap-3">
        <ScanLine className="mt-0.5 h-5 w-5 shrink-0 text-[var(--client-accent)]" aria-hidden="true" />
        <div className="min-w-0">
          <h3 id="dine-in-table-qr-title" className="font-medium text-[var(--client-heading)]">Scannez le QR de votre table</h3>
          <p className="mt-1 text-sm leading-5 text-[var(--client-muted)]">Le QR imprimé sur la table ouvre le menu correspondant et confirme où vous souhaitez commander.</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl bg-black">
        <video ref={videoRef} playsInline muted aria-label="Caméra pour scanner le QR de la table" className={`aspect-video w-full object-cover ${cameraState === "off" ? "hidden" : "block"}`} />
        {cameraState === "off" && (
          <div className="flex aspect-[16/9] flex-col items-center justify-center gap-3 px-5 text-center text-white">
            <ScanLine className="h-8 w-8 text-white/80" aria-hidden="true" />
            <p className="text-sm text-white/80">Placez le QR de la table dans le cadre de la caméra.</p>
          </div>
        )}
      </div>

      {cameraState === "off" ? (
        <Button type="button" onClick={() => void startCamera()} disabled={!ReaderConstructor} className="min-h-11 w-full gap-2 bg-[var(--client-accent)] text-[var(--client-on-accent)] hover:brightness-95">
          <Camera className="h-4 w-4" aria-hidden="true" /> {ReaderConstructor ? "Ouvrir la caméra" : "Préparation du lecteur QR…"}
        </Button>
      ) : (
        <Button type="button" variant="outline" onClick={stopCamera} className="min-h-11 w-full gap-2">
          <CameraOff className="h-4 w-4" aria-hidden="true" /> Arrêter la caméra
        </Button>
      )}
      {cameraState === "starting" && <p role="status" className="text-sm text-[var(--client-muted)]">Ouverture de la caméra…</p>}

      <form onSubmit={handleSubmit} className="space-y-2 border-t border-[var(--client-border)] pt-4">
        <label htmlFor="table-qr-value" className="text-sm font-medium text-[var(--client-heading)]">Ou collez le lien du QR de table</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input id="table-qr-value" value={value} onChange={(event) => setValue(event.target.value)} placeholder="Lien QR du restaurant" autoComplete="off" className="min-h-11 min-w-0 flex-1 bg-[var(--client-surface)] text-base text-[var(--client-text)]" />
          <Button type="submit" variant="outline" className="min-h-11 sm:shrink-0">Vérifier le QR</Button>
        </div>
      </form>

      {(scanError || error) && <p role="alert" className="text-sm text-red-700">{scanError || error}</p>}
      {isResolving && <p role="status" className="text-sm text-[var(--client-muted)]">Vérification de la table…</p>}
      <Button type="button" variant="ghost" onClick={onCancel} disabled={isResolving} className="w-full">Retour aux informations</Button>
    </section>
  );
}
