import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import {
  getDeliverySettingsWithDefaults,
  updateDeliverySettings,
  DeliverySettings,
  DINE_IN_VERIFICATION_MODES,
  toggleDineInControl,
} from "@/services/deliveryService";
import { ArrowUpRight, MapPinned, Package, Truck, UtensilsCrossed, Save } from "lucide-react";
import DeliverySettingsLoadingSkeleton from "./DeliverySettingsLoadingSkeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";
import { useAuth } from "@/contexts/AuthContext";
import { getDineInArea } from "@/services/dineInLocationService";

const DeliverySettingsTab: React.FC = () => {
  const queryClient = useQueryClient();
  const { restaurantId } = useAuth();
  const [settingsDraft, setSettingsDraft] = useState<DeliverySettings | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const saveInFlightRef = useRef(false);

  const {
    data: settings,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.deliverySettings(restaurantId ?? "pending"),
    queryFn: () => getDeliverySettingsWithDefaults(restaurantId!),
    enabled: Boolean(restaurantId),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (settings) {
      setSettingsDraft(settings);
    }
  }, [settings]);

  useEffect(() => {
    if (error) {
      logger.error("Erreur lors du chargement des paramètres de livraison", { error });
      toast.error("Erreur lors du chargement des paramètres");
    }
  }, [error]);

  const saveSettingsMutation = useMutation({
    mutationFn: (nextSettings: DeliverySettings) => {
      if (!restaurantId) {
        throw new Error("Restaurant introuvable");
      }
      return updateDeliverySettings(nextSettings, restaurantId);
    },
    onSuccess: async (savedSettings) => {
      setSaveError(null);
      setSettingsDraft(savedSettings);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.deliverySettings(savedSettings.restaurant_id),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.client.deliverySettings(savedSettings.restaurant_id),
        }),
      ]);
      toast.success("Paramètres sauvegardés avec succès");
    },
    onError: (mutationError) => {
      logger.error("Erreur lors de la sauvegarde des paramètres de livraison", { mutationError });
      const message = mutationError instanceof Error && mutationError.message.trim()
        ? mutationError.message
        : "Vérifiez vos droits et réessayez.";
      setSaveError(message);
      toast.error("Paramètres non enregistrés", { description: message });
    },
  });

  const handleSave = async () => {
    if (!settingsDraft || !restaurantId || saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    setSavingAll(true);
    setSaveError(null);
    try {
      if (settingsDraft.dine_in_enabled) {
        let area;
        try {
          area = await getDineInArea(restaurantId);
        } catch {
          const message = "Impossible de vérifier le périmètre. Réessayez.";
          setSaveError(message);
          toast.error(message);
          return;
        }
        if (!area || area.length < 3) {
          const message = "Délimitez le périmètre avant d'activer les commandes sur place.";
          setSaveError(message);
          toast.error(message);
          return;
        }
      }
      await saveSettingsMutation.mutateAsync(settingsDraft);
    } catch {
      // La mutation affiche déjà son message d'erreur et conserve le brouillon.
    } finally {
      saveInFlightRef.current = false;
      setSavingAll(false);
    }
  };

  const handleToggle = (key: keyof Pick<DeliverySettings, 'pickup_enabled' | 'delivery_enabled' | 'dine_in_enabled'>, value: boolean) => {
    if (settingsDraft) {
      setSettingsDraft({
        ...settingsDraft,
        [key]: value
      });
    }
  };

  if (isLoading || !restaurantId) {
    return <DeliverySettingsLoadingSkeleton />;
  }

  if (!settingsDraft) {
    return (
      <div className="text-center p-8">
        <p className="text-gray-500">Impossible de charger les paramètres de livraison</p>
        <Button onClick={() => refetch()} className="mt-4">
          Réessayer
        </Button>
      </div>
    );
  }

  const deliveryMethods = [
    {
      key: 'pickup_enabled' as const,
      title: 'À emporter',
      description: 'Retrait au restaurant',
      icon: Package,
      enabled: settingsDraft.pickup_enabled,
    },
    {
      key: 'delivery_enabled' as const,
      title: 'Livraison',
      description: 'Livraison à domicile',
      icon: Truck,
      enabled: settingsDraft.delivery_enabled,
    },
    {
      key: 'dine_in_enabled' as const,
      title: 'Sur place',
      description: 'Commande à table par QR code',
      icon: UtensilsCrossed,
      enabled: settingsDraft.dine_in_enabled,
    },
  ];
  const isSelectedModeSaved = Boolean(settings?.id && settings.dine_in_enabled) &&
    settings?.dine_in_verification_mode === settingsDraft.dine_in_verification_mode;

  return (
    <section aria-labelledby="order-modes-title" className="min-w-0 rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 pt-5 sm:px-6">
        <h2 id="order-modes-title" className="text-lg font-medium text-slate-950">Services proposés</h2>
        <p className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
          {deliveryMethods.filter((method) => method.enabled).length} sur {deliveryMethods.length} activés
        </p>
      </div>
      <div className="space-y-6 p-4 sm:p-6">

        <div className="divide-y divide-border border-y border-border">
          {deliveryMethods.map((method) => {
            const Icon = method.icon;
            return (
              <div
                key={method.key} 
                data-order-mode-row
                className="flex items-center justify-between gap-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${method.enabled ? 'bg-primary/5 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-slate-950">{method.title}</h3>
                    <p className="mt-1 text-sm leading-5 text-slate-600">{method.description}</p>
                  </div>
                </div>
                <Switch checked={method.enabled} onCheckedChange={(checked) => handleToggle(method.key, checked)} aria-label={`Activer ${method.title}`} className="shrink-0" />
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <MapPinned className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-foreground">Périmètre du restaurant</h3>
              <p className="mt-1 text-sm leading-5 text-muted-foreground">Délimitez la zone autorisée pour les commandes sur place.</p>
            </div>
          </div>
          <Button asChild variant="outline" className="min-h-11 shrink-0">
            <Link to="/admin/settings/perimetre">Délimiter le périmètre <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>
          </Button>
        </div>

        {settingsDraft.dine_in_enabled && (
          <div className="space-y-1">
            <div className="pb-3">
              <h3 className="text-base font-semibold text-foreground">Validation des commandes sur place</h3>
              <p className="mt-1 text-sm text-slate-600">Le périmètre est toujours vérifié. Activez au besoin un contrôle complémentaire.</p>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-border bg-muted/40 px-3 py-3">
              <div>
                <p className="text-sm font-medium text-slate-950">Vérification du périmètre</p>
                <p className="text-xs text-slate-600">Obligatoire pour chaque commande sur place</p>
              </div>
              <Switch checked disabled aria-label="Vérification du périmètre obligatoire" className="shrink-0" />
            </div>
            {(["manual", "rotating_qr"] as const).map((control) => {
              const mode = DINE_IN_VERIFICATION_MODES.find((item) => item.value === control)!;
              return (
                <div key={control} className="flex items-center justify-between gap-4 border-b border-border px-3 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-950">{mode.label}</p>
                    <p className="text-xs leading-5 text-slate-600">{mode.description}</p>
                  </div>
                  <Switch
                    checked={settingsDraft.dine_in_verification_mode === control}
                    onCheckedChange={(checked) => setSettingsDraft({
                      ...settingsDraft,
                      dine_in_verification_mode: toggleDineInControl(settingsDraft.dine_in_verification_mode, control, checked),
                    })}
                    aria-label={`Activer ${mode.label}`}
                    className="shrink-0"
                  />
                </div>
              );
            })}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-sm">
              <span className={isSelectedModeSaved ? "text-emerald-700" : "text-amber-700"}>
                {isSelectedModeSaved ? "Mode actif" : "Enregistrez pour activer ce mode"}
              </span>
              {isSelectedModeSaved && settingsDraft.dine_in_verification_mode === "manual" && (
                <Link to="/admin/orders" className="font-medium text-[#722F37] underline-offset-4 hover:underline focus-visible:underline">
                  Voir les commandes à valider
                </Link>
              )}
              {isSelectedModeSaved && settingsDraft.dine_in_verification_mode === "rotating_qr" && (
                <Link to="/admin/tables" className="font-medium text-[#722F37] underline-offset-4 hover:underline focus-visible:underline">
                  Afficher le QR depuis Tables
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col items-end gap-3 border-t border-[#E8E6E0] pt-5">
          {saveError && <p role="alert" className="w-full break-words rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{saveError}</p>}
          <Button
            onClick={handleSave}
            disabled={savingAll || saveSettingsMutation.isPending}
            className="min-h-11 w-full sm:w-auto"
          >
            <Save className="mr-2 h-4 w-4" />
            {savingAll || saveSettingsMutation.isPending ? "Sauvegarde…" : "Sauvegarder les paramètres"}
          </Button>
        </div>
      </div>
    </section>
  );
};

export default DeliverySettingsTab;
