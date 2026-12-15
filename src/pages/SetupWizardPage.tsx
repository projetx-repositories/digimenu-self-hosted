import React, { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Cloud,
  Database,
  Globe,
  HardDrive,
  Loader2,
  Lock,
  Mail,
  Server,
  ShieldCheck,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { SUPPORTED_DIAL_CODES } from "@/utils/validators";
import type { DeploymentMode, MediaProvider } from "@/config/runtimeConfig";
import { resolveRuntimeEnv } from "@/config/runtimeConfig";
import {
  completeInstanceSetup,
  fetchPlatformSettings,
  probeMediaStorageProvider,
  type StorageProbeResult,
} from "@/services/platformSetupService";

const CURRENCIES = ["FCFA", "EUR", "USD", "XAF", "XOF", "CDF"] as const;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const SetupWizardPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { refreshRestaurant } = useAuth();

  const { data: platformSettings, isLoading: isCheckingState } = useQuery({
    queryKey: ["platform-settings"],
    queryFn: fetchPlatformSettings,
    staleTime: 0,
  });

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [slugTouched, setSlugTouched] = useState(false);

  // Step 1 state
  const [restaurantName, setRestaurantName] = useState("Mon Restaurant");
  const [restaurantSlug, setRestaurantSlug] = useState("mon-restaurant");
  const [currency, setCurrency] = useState<string>("FCFA");
  const [deploymentMode, setDeploymentMode] = useState<DeploymentMode>("single");
  const [defaultDialCode, setDefaultDialCode] = useState("+242");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");

  // Step 2 state (Storage choice)
  const [storageChoice, setStorageChoice] = useState<"supabase_local" | "supabase_s3" | "cloudinary" | "custom">("supabase_local");
  const [cloudinaryCloudName, setCloudinaryCloudName] = useState("");
  const [cloudinaryUploadPreset, setCloudinaryUploadPreset] = useState("");
  const [customUploadUrl, setCustomUploadUrl] = useState("");
  const [probeResult, setProbeResult] = useState<StorageProbeResult | null>(null);
  const [isProbing, setIsProbing] = useState(false);

  // Step 3 submission state
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!slugTouched) {
      setRestaurantSlug(slugify(restaurantName) || "mon-restaurant");
    }
  }, [restaurantName, slugTouched]);

  const resolvedMediaProvider: MediaProvider = useMemo(() => {
    if (storageChoice === "cloudinary") return "cloudinary";
    if (storageChoice === "custom") return "custom";
    return "supabase";
  }, [storageChoice]);

  if (isCheckingState) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F5F1] px-4">
        <div className="flex items-center gap-3 text-slate-700">
          <Loader2 className="h-5 w-5 animate-spin text-[#722F37]" />
          <span>Vérification de l’état de l’instance DigiMenu…</span>
        </div>
      </div>
    );
  }

  const isSelfHostedEdition =
    platformSettings?.app_edition === "self_hosted" ||
    resolveRuntimeEnv().appEdition === "self_hosted";

  // Once setup is completed, permanently redirect away from /setup
  if (platformSettings?.setup_completed) {
    return <Navigate to="/admin" replace />;
  }

  const validateStep1 = (): boolean => {
    setError("");
    if (restaurantName.trim().length < 2) {
      setError("Le nom du restaurant doit contenir au moins 2 caractères.");
      return false;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(restaurantSlug)) {
      setError("Le lien URL (slug) ne doit contenir que des lettres minuscules, chiffres et tirets.");
      return false;
    }
    if (!adminEmail.trim() || !adminEmail.includes("@")) {
      setError("Veuillez saisir une adresse email administrateur valide.");
      return false;
    }
    if (adminPassword.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return false;
    }
    if (adminPassword !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setError("");
    if (storageChoice === "cloudinary" && (!cloudinaryCloudName.trim() || !cloudinaryUploadPreset.trim())) {
      setError("Renseignez votre Cloud Name et votre Upload Preset Cloudinary.");
      return false;
    }
    if (storageChoice === "custom" && !/^https?:\/\//i.test(customUploadUrl.trim())) {
      setError("Renseignez une URL d’upload valide commençant par http:// ou https://.");
      return false;
    }
    return true;
  };

  const handleTestStorage = async () => {
    setIsProbing(true);
    setProbeResult(null);
    const result = await probeMediaStorageProvider({
      provider: resolvedMediaProvider,
      cloudinaryCloudName,
      cloudinaryUploadPreset,
      customMediaUploadUrl: customUploadUrl,
    });
    setProbeResult(result);
    setIsProbing(false);
  };

  const handleCompleteSetup = async () => {
    setError("");
    if (setupToken.trim().length < 32) {
      setError("Saisissez le code d'installation fourni par votre serveur.");
      return;
    }
    setIsSubmitting(true);
    try {
      await completeInstanceSetup({
        setupToken: setupToken.trim(),
        adminEmail,
        adminPassword,
        restaurantName,
        restaurantSlug,
        currency,
        deploymentMode: isSelfHostedEdition ? "single" : deploymentMode,
        defaultPhoneDialCode: defaultDialCode,
        mediaProvider: resolvedMediaProvider,
        cloudinaryCloudName: storageChoice === "cloudinary" ? cloudinaryCloudName : undefined,
        cloudinaryUploadPreset: storageChoice === "cloudinary" ? cloudinaryUploadPreset : undefined,
        customMediaUploadUrl: storageChoice === "custom" ? customUploadUrl : undefined,
      });

      await queryClient.invalidateQueries({ queryKey: ["platform-settings"] });
      await refreshRestaurant();
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue lors de l’initialisation.",
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#722F37]/20 bg-white px-3.5 py-1 text-xs font-medium text-[#722F37]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Premier lancement — Supabase + DigiMenu Self-Hosted
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Configuration de votre serveur DigiMenu
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Configurez votre établissement et votre espace de stockage en 3 étapes simples.
          </p>
        </div>

        {/* Stepper */}
        <ol className="mb-6 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-2 text-xs font-medium">
          {[
            { num: 1, label: "1. Établissement & Admin" },
            { num: 2, label: "2. Stockage des médias" },
            { num: 3, label: "3. Confirmation" },
          ].map((item) => (
            <li
              key={item.num}
              className={`rounded-lg px-3 py-2 text-center ${
                step === item.num
                  ? "bg-[#722F37] text-white"
                  : step > item.num
                    ? "bg-emerald-50 text-emerald-800"
                    : "text-slate-500"
              }`}
            >
              {item.label}
            </li>
          ))}
        </ol>

        {/* Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {error && (
            <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="setup-resto-name" className="flex items-center gap-1.5">
                    <Store className="h-4 w-4 text-[#722F37]" />
                    Nom du restaurant
                  </Label>
                  <Input
                    id="setup-resto-name"
                    value={restaurantName}
                    onChange={(e) => setRestaurantName(e.target.value)}
                    placeholder="Ex : Le Jardin Gourmand"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="setup-resto-slug">Lien de votre carte (/r/…)</Label>
                  <Input
                    id="setup-resto-slug"
                    value={restaurantSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setRestaurantSlug(slugify(e.target.value));
                    }}
                    placeholder="le-jardin-gourmand"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="setup-currency">Devise</Label>
                  <select
                    id="setup-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                  >
                    {CURRENCIES.map((cur) => (
                      <option key={cur} value={cur}>{cur}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="setup-dial">Indicatif téléphone par défaut</Label>
                  <select
                    id="setup-dial"
                    value={defaultDialCode}
                    onChange={(e) => setDefaultDialCode(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                  >
                    {SUPPORTED_DIAL_CODES.map((opt) => (
                      <option key={opt.code} value={opt.code}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                {!isSelfHostedEdition && (
                  <div className="space-y-1.5">
                    <Label htmlFor="setup-mode">Mode de la plateforme</Label>
                    <select
                      id="setup-mode"
                      value={deploymentMode}
                      onChange={(e) => setDeploymentMode(e.target.value as DeploymentMode)}
                      className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="multi">Plateforme Multi-Restaurants (SaaS)</option>
                      <option value="single">Mono-Restaurant dédié</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 pt-5">
                <h2 className="mb-3 text-sm font-semibold text-slate-900">
                  Compte Propriétaire & Super-Administrateur
                </h2>
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="setup-email" className="flex items-center gap-1.5">
                      <Mail className="h-4 w-4 text-[#722F37]" />
                      Email administrateur
                    </Label>
                    <Input
                      id="setup-email"
                      type="email"
                      autoComplete="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="contact@monrestaurant.com"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="setup-pw" className="flex items-center gap-1.5">
                        <Lock className="h-4 w-4 text-[#722F37]" />
                        Mot de passe (8+ caractères)
                      </Label>
                      <Input
                        id="setup-pw"
                        type="password"
                        autoComplete="new-password"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="setup-pw-confirm">Confirmer le mot de passe</Label>
                      <Input
                        id="setup-pw-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  onClick={() => {
                    if (validateStep1()) setStep(2);
                  }}
                  className="bg-[#722F37] text-white hover:bg-[#5b252c]"
                >
                  Continuer vers le stockage →
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <p className="text-sm text-slate-600">
                Choisissez où enregistrer les photos de vos plats et le logo de votre restaurant :
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    id: "supabase_local" as const,
                    icon: HardDrive,
                    title: "Supabase Storage Local",
                    badge: "Recommandé • Inclus",
                    desc: "Stocké directement sur votre serveur avec optimisation WebP automatique. Aucun compte externe requis.",
                  },
                  {
                    id: "supabase_s3" as const,
                    icon: Database,
                    title: "Cloud S3 via Supabase",
                    badge: "AWS S3 • R2 • MinIO",
                    desc: "Utilise Supabase Storage relié à un bucket externe compatible S3 (sans exposer vos clés au navigateur).",
                  },
                  {
                    id: "cloudinary" as const,
                    icon: Cloud,
                    title: "Cloudinary CDN",
                    badge: "Cloud externe",
                    desc: "Téléversement direct vers votre espace Cloudinary via un Upload Preset non signé.",
                  },
                  {
                    id: "custom" as const,
                    icon: Server,
                    title: "Autre serveur / API HTTP",
                    badge: "Personnalisé",
                    desc: "Envoie les fichiers en POST multipart/form-data vers votre propre serveur média ou CDN interne.",
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = storageChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setStorageChoice(opt.id);
                        setProbeResult(null);
                      }}
                      className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                        active
                          ? "border-[#722F37] bg-[#722F37]/5 ring-1 ring-[#722F37]"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="mb-2 flex w-full items-center justify-between">
                        <Icon className={`h-5 w-5 ${active ? "text-[#722F37]" : "text-slate-500"}`} />
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {opt.badge}
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-slate-900">{opt.title}</span>
                      <span className="mt-1 text-xs text-slate-600">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>

              {storageChoice === "supabase_s3" && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  <strong>Sécurité des clés S3 :</strong> vos clés secrètes S3/R2/MinIO ne transitent jamais par le navigateur. DigiMenu active immédiatement le moteur Supabase Storage, et vous pouvez relier le bucket S3 sur le serveur via <code>digimenu configure</code>.
                </div>
              )}

              {storageChoice === "cloudinary" && (
                <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="setup-cld-name">Cloudinary Cloud Name</Label>
                    <Input
                      id="setup-cld-name"
                      value={cloudinaryCloudName}
                      onChange={(e) => setCloudinaryCloudName(e.target.value)}
                      placeholder="ex: mon-resto-cloud"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="setup-cld-preset">Upload Preset (Unsigned)</Label>
                    <Input
                      id="setup-cld-preset"
                      value={cloudinaryUploadPreset}
                      onChange={(e) => setCloudinaryUploadPreset(e.target.value)}
                      placeholder="ex: digimenu_unsigned"
                    />
                  </div>
                </div>
              )}

              {storageChoice === "custom" && (
                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <Label htmlFor="setup-custom-url" className="flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-[#722F37]" />
                    URL de votre endpoint d’upload HTTP (POST multipart/form-data)
                  </Label>
                  <Input
                    id="setup-custom-url"
                    value={customUploadUrl}
                    onChange={(e) => setCustomUploadUrl(e.target.value)}
                    placeholder="https://cdn.monrestaurant.com/api/upload"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleTestStorage}
                  disabled={isProbing}
                >
                  {isProbing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Test en cours…
                    </>
                  ) : (
                    "Tester la connexion au stockage"
                  )}
                </Button>
                {probeResult && (
                  <span
                    className={`text-xs font-medium ${
                      probeResult.ok ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    {probeResult.ok ? "✔ " : "✖ "}
                    {probeResult.message}
                  </span>
                )}
              </div>

              <div className="flex justify-between border-t border-slate-200 pt-5">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  ← Retour
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    if (validateStep2()) setStep(3);
                  }}
                  className="bg-[#722F37] text-white hover:bg-[#5b252c]"
                >
                  Vérifier et terminer →
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <h2 className="mb-3 font-semibold text-slate-900">Récapitulatif de votre installation</h2>
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-slate-500">Établissement</dt>
                    <dd className="font-medium text-slate-900">{restaurantName} ({currency})</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">URL publique de la carte</dt>
                    <dd className="font-mono text-xs text-slate-900">/r/{restaurantSlug}/commander</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Propriétaire Super-Admin</dt>
                    <dd className="font-medium text-slate-900">{adminEmail}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Espace de stockage des médias</dt>
                    <dd className="font-medium text-slate-900">
                      {storageChoice === "supabase_local" && "Supabase Storage Local + ImgProxy"}
                      {storageChoice === "supabase_s3" && "Supabase Storage (prêt pour S3 externe)"}
                      {storageChoice === "cloudinary" && `Cloudinary (${cloudinaryCloudName})`}
                      {storageChoice === "custom" && `Serveur HTTP (${customUploadUrl})`}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="setup-token">Code d'installation du serveur</Label>
                <Input
                  id="setup-token"
                  type="password"
                  autoComplete="off"
                  value={setupToken}
                  onChange={(e) => setSetupToken(e.target.value)}
                  placeholder="Code généré lors de l'installation"
                />
                <p className="text-xs text-slate-600">
                  Retrouvez INITIAL_SETUP_TOKEN dans le fichier .env.secrets du serveur ou dans les variables de Dokploy.
                </p>
              </div>

              <p className="flex items-start gap-2 text-xs text-slate-600">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                Une fois validé, cet assistant d’installation (<code>/setup</code>) sera définitivement verrouillé pour sécuriser votre serveur.
              </p>

              <div className="flex justify-between border-t border-slate-200 pt-5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(2)}
                  disabled={isSubmitting}
                >
                  ← Modifier
                </Button>
                <Button
                  type="button"
                  onClick={handleCompleteSetup}
                  disabled={isSubmitting}
                  className="bg-[#722F37] text-white hover:bg-[#5b252c]"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Initialisation en cours…
                    </>
                  ) : (
                    "Lancer mon espace DigiMenu"
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SetupWizardPage;
