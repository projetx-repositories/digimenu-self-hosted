import { useState } from "react";
import { Check, Eye, ImageOff, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ClientThemeCardStatus = "available" | "coming-soon";

export interface ClientThemeCardTheme {
  id: string;
  label: string;
  description: string;
  features: string[];
}

interface ClientThemeCardProps {
  theme: ClientThemeCardTheme;
  isActive?: boolean;
  status?: ClientThemeCardStatus;
  disabled?: boolean;
  previewUrl?: string;
  previewImageUrl?: string | null;
  previewAlt?: string | null;
  onSelect?: () => void;
  selectLabel?: string;
  presentation?: "gallery" | "compact";
}

const MissingCapture = () => (
  <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-5 text-center text-slate-500">
    <ImageOff className="h-5 w-5" aria-hidden="true" />
    <span className="text-sm font-medium">Capture bientôt disponible</span>
    <span className="text-xs">Elle sera ajoutée par l’équipe DigiMenu.</span>
  </div>
);

const ClientThemeCard = ({
  theme,
  isActive = false,
  status = "available",
  disabled = false,
  previewUrl,
  previewImageUrl = null,
  previewAlt,
  onSelect,
  selectLabel = "Utiliser ce thème",
  presentation = "gallery",
}: ClientThemeCardProps) => {
  const [imageFailed, setImageFailed] = useState(false);
  const unavailable = status === "coming-soon";
  const hasCapture = Boolean(previewImageUrl) && !imageFailed;

  return (
    <article
      data-state={isActive ? "selected" : unavailable ? "coming-soon" : "idle"}
      className={`group overflow-hidden rounded-2xl border bg-white transition-[border-color,box-shadow] ${
        isActive ? "border-slate-950 shadow-[0_12px_32px_rgba(15,23,42,0.12)]" : "border-slate-200 shadow-sm hover:border-slate-300"
      }`}
    >
      <div className={`relative overflow-hidden border-b border-slate-100 bg-slate-50 ${presentation === "compact" ? "aspect-[16/8] p-2" : "aspect-[16/10] p-3 sm:p-4"}`}>
        {hasCapture ? (
          <img
            src={previewImageUrl!}
            alt={previewAlt || `Capture du thème ${theme.label}`}
            className="h-full w-full rounded-xl object-cover object-top shadow-sm"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <MissingCapture />
        )}
        <div className="absolute left-5 top-5">
          {isActive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white shadow-sm">
              <Check className="h-3.5 w-3.5" /> Thème actif
            </span>
          ) : unavailable ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
              <LockKeyhole className="h-3.5 w-3.5" /> Bientôt
            </span>
          ) : null}
        </div>
      </div>

      <div className={`flex flex-col p-5 ${presentation === "compact" ? "min-h-0" : "min-h-64"}`}>
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-slate-950">{theme.label}</h3>
          <p className="mt-1.5 min-h-10 text-sm leading-5 text-slate-500">{theme.description}</p>
        </div>

        <div className={`mt-4 flex flex-wrap gap-2 ${presentation === "compact" ? "hidden" : ""}`}>
          {theme.features.slice(0, 3).map((feature) => (
            <span key={feature} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
              {feature}
            </span>
          ))}
        </div>

        <div className={`mt-auto grid gap-2 pt-5 ${previewUrl && status === "available" ? "grid-cols-2" : "grid-cols-1"}`}>
          {previewUrl && status === "available" ? (
            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Eye className="h-4 w-4" /> Prévisualiser
            </a>
          ) : null}

          {unavailable ? (
            <Button type="button" disabled className="w-full">Bientôt disponible</Button>
          ) : isActive ? (
            <Button type="button" variant="outline" disabled aria-label={`Thème ${theme.label} actif`} className="w-full">
              <Check className="h-4 w-4" /> Thème actif
            </Button>
          ) : (
            <Button
              type="button"
              disabled={disabled || !onSelect}
              aria-label={`${selectLabel} ${theme.label}`}
              className="w-full bg-slate-950 text-white hover:bg-slate-800"
              onClick={onSelect}
            >
              {selectLabel}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
};

export default ClientThemeCard;
