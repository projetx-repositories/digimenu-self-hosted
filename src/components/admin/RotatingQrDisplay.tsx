import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { QrCode, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { issueRotatingDineInToken, type RotatingDineInToken } from "@/services/dineInAccessService";

export default function RotatingQrDisplay({ restaurantId }: { restaurantId: string }) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<RotatingDineInToken | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [refreshRevision, setRefreshRevision] = useState(0);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let timer: number | undefined;
    const clock = window.setInterval(() => setNow(Date.now()), 1000);

    const rotate = async () => {
      try {
        const next = await issueRotatingDineInToken(restaurantId);
        if (!active) return;
        setToken(next);
        setError(null);
        timer = window.setTimeout(rotate, 70_000);
      } catch (cause) {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "Impossible de renouveler le QR");
        timer = window.setTimeout(rotate, 10_000);
      }
    };

    void rotate();
    return () => {
      active = false;
      window.clearInterval(clock);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [open, restaurantId, refreshRevision]);

  const secondsLeft = token ? Math.max(0, Math.ceil((new Date(token.expiresAt).getTime() - now) / 1000)) : 0;
  const activeToken = token && secondsLeft > 0 ? token : null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8E6E0] bg-white p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-medium text-slate-950">Accès sur place par QR renouvelé</h2>
          <p className="mt-1 max-w-xl text-sm leading-5 text-slate-600">Affichez ce QR sur un appareil du restaurant. Le client scanne d’abord le QR imprimé de sa table, puis ce QR temporaire.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => setOpen(true)} className="min-h-11 gap-2">
          <QrCode className="h-4 w-4" aria-hidden="true" /> Afficher le QR
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>QR renouvelé du restaurant</DialogTitle>
            <DialogDescription>À scanner après le QR de la table. Un nouveau code remplace l’ancien automatiquement.</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-4 py-3">
            {activeToken ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <QRCodeSVG value={`digimenu:qr:${activeToken.token}`} size={248} level="M" marginSize={0} />
              </div>
            ) : (
              <div className="flex h-[282px] w-[282px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-center text-sm text-slate-600">
                {error ? "QR indisponible" : "Préparation du QR…"}
              </div>
            )}
            {activeToken ? (
              <>
                <p className="text-sm tabular-nums text-slate-600">Renouvellement dans {secondsLeft} s</p>
                <p className="break-all text-center font-mono text-sm tracking-wider text-slate-800" aria-label="Code de saisie manuelle">{activeToken.token.match(/.{1,8}/g)?.join(" ")}</p>
              </>
            ) : null}
            {error ? <p role="alert" className="text-center text-sm text-red-700">{error}</p> : null}
            <Button type="button" variant="outline" onClick={() => setRefreshRevision((current) => current + 1)} className="min-h-11 gap-2">
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Régénérer le QR
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
