import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authorizeTableSession, getTableSessionAuthorization } from "@/services/dineInAccessService";

interface DineInQrCheckProps {
  tableId: string;
  clientId: string | null;
  onAuthorizedChange: (authorized: boolean) => void;
}

const normalizeCode = (value: string) => value
  .replace(/^digimenu:qr:/i, "")
  .replace(/\s/g, "")
  .toLowerCase();

export default function DineInQrCheck({ tableId, clientId, onAuthorizedChange }: DineInQrCheckProps) {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"checking" | "needed" | "scanning" | "authorizing" | "authorized">("checking");
  const [error, setError] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerRef = useRef<{ stop: () => void } | null>(null);
  const scanGeneration = useRef(0);

  const stopCamera = useCallback(() => {
    scanGeneration.current += 1;
    scannerRef.current?.stop();
    scannerRef.current = null;
    const stream = videoRef.current?.srcObject;
    if (stream instanceof MediaStream) stream.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  useEffect(() => {
    let active = true;
    onAuthorizedChange(false);
    setExpiresAt(null);
    if (!clientId) {
      setStatus("checking");
      return () => { active = false; };
    }
    setStatus("checking");
    setError(null);
    void getTableSessionAuthorization(tableId)
      .then((authorization) => {
        if (!active) return;
        const valid = Boolean(authorization);
        setStatus(valid ? "authorized" : "needed");
        setExpiresAt(authorization?.expiresAt ?? null);
        onAuthorizedChange(valid);
      })
      .catch(() => {
        if (!active) return;
        setStatus("needed");
        setError("Vérification indisponible. Vous pouvez réessayer avec le QR.");
      });
    return () => { active = false; };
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

  const authorize = useCallback(async (rawCode: string) => {
    const normalized = normalizeCode(rawCode);
    if (!/^[0-9a-f]{32}$/.test(normalized)) {
      setError("Ce code QR n’est pas valide.");
      setStatus("needed");
      return;
    }
    stopCamera();
    setStatus("authorizing");
    setError(null);
    try {
      const authorization = await authorizeTableSession(tableId, normalized);
      setExpiresAt(authorization.expiresAt);
      setStatus("authorized");
      onAuthorizedChange(true);
      setCode("");
    } catch (cause) {
      setStatus("needed");
      setError(cause instanceof Error && /invalide|expiré/i.test(cause.message)
        ? "Scannez le code QR actuel du restaurant." : "Code non vérifié. Réessayez.");
      onAuthorizedChange(false);
    }
  }, [tableId, onAuthorizedChange, stopCamera]);

  const startCamera = async () => {
    if (!clientId) return;
    const generation = ++scanGeneration.current;
    setError(null);
    setStatus("scanning");
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      if (!videoRef.current) return;
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: "environment" } },
        videoRef.current,
        (result, _scanError, scanControls) => {
          if (!result) return;
          scanControls.stop();
          void authorize(result.getText());
        },
      );
      if (generation !== scanGeneration.current) controls.stop();
      else scannerRef.current = controls;
    } catch {
      stopCamera();
      setStatus("needed");
      setError("Caméra indisponible. Saisissez le code affiché dans le restaurant.");
    }
  };

  const toggleCamera = () => {
    if (status === "scanning") {
      stopCamera();
      setStatus("needed");
    } else {
      void startCamera();
    }
  };

  return (
    <section aria-labelledby="dine-in-qr-title" className="rounded-xl border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-4">
      <div className="flex items-start gap-3">
        <ScanLine className="mt-0.5 h-5 w-5 shrink-0 text-[var(--client-accent)]" aria-hidden="true" />
        <div className="min-w-0">
          <h3 id="dine-in-qr-title" className="font-medium text-[var(--client-heading)]">Vérifier votre présence</h3>
          <p className="mt-1 text-sm leading-5 text-[var(--client-muted)]">Scannez le QR renouvelé affiché dans le restaurant pour commander à cette table.</p>
        </div>
      </div>

      {status === "authorized" ? (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm font-medium text-[var(--client-accent)]">
          <Check className="h-4 w-4" aria-hidden="true" /> Table vérifiée. Vous pouvez confirmer votre commande.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          <Button type="button" variant="outline" onClick={toggleCamera}
            disabled={!clientId || status === "checking" || status === "authorizing"} className="min-h-11 w-full gap-2 text-[var(--client-text)]">
            <Camera className="h-4 w-4" aria-hidden="true" /> {status === "scanning" ? "Arrêter la caméra" : "Scanner le QR"}
          </Button>
          <video ref={videoRef} playsInline muted aria-label="Aperçu de la caméra pour scanner le QR" className={`w-full rounded-lg bg-black ${status === "scanning" ? "aspect-video" : "hidden"}`} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input aria-label="Code QR affiché dans le restaurant" placeholder="Ou saisir le code affiché" value={code}
              onChange={(event) => setCode(event.target.value)} autoCapitalize="off" autoComplete="off"
              className="min-h-11 flex-1 bg-[var(--client-surface)] text-base text-[var(--client-text)]" />
            <Button type="button" onClick={() => void authorize(code)} disabled={!clientId || status === "authorizing" || status === "checking" || !code.trim()}
              className="min-h-11 bg-[var(--client-accent)] text-[var(--client-on-accent)]">
              {status === "authorizing" ? "Vérification…" : "Vérifier"}
            </Button>
          </div>
          {status === "checking" ? <p className="text-sm text-[var(--client-muted)]">Vérification de votre accès…</p> : null}
          {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
        </div>
      )}
    </section>
  );
}
