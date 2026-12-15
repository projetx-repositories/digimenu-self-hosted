import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/utils/logger";

export const DINE_IN_VERIFICATION_MODES = [
  { value: "manual", label: "Validation par un employé", description: "Après vérification de la position, les commandes attendent l’accord de l’équipe avant d’entrer dans l’addition." },
  { value: "rotating_qr", label: "QR renouvelé", description: "Après vérification de la position, le client scanne le QR temporaire affiché depuis Tables." },
  { value: "geofence", label: "Périmètre seul", description: "Le client vérifie sa position dans la zone du restaurant avant de commander." },
] as const;

export type DineInVerificationMode = (typeof DINE_IN_VERIFICATION_MODES)[number]["value"];

export function normalizeDineInVerificationMode(value: unknown): DineInVerificationMode {
  return DINE_IN_VERIFICATION_MODES.find((mode) => mode.value === value)?.value ?? "manual";
}

export function toggleDineInControl(
  current: DineInVerificationMode,
  control: "manual" | "rotating_qr",
  checked: boolean,
): DineInVerificationMode {
  return checked ? control : current === control ? "geofence" : current;
}

export interface DeliverySettings {
  id?: string;
  restaurant_id: string;
  pickup_enabled: boolean;
  delivery_enabled: boolean;
  dine_in_enabled: boolean;
  dine_in_verification_mode: DineInVerificationMode;
  min_order_amount: number;
  delivery_fee: number;
  estimated_delivery_time: number;
  estimated_pickup_time: number;
  created_at?: string;
  updated_at?: string;
}

export const createDefaultDeliverySettings = (restaurantId: string): DeliverySettings => ({
  restaurant_id: restaurantId,
  pickup_enabled: true,
  delivery_enabled: true,
  dine_in_enabled: false,
  dine_in_verification_mode: "manual",
  min_order_amount: 0,
  delivery_fee: 0,
  estimated_delivery_time: 30,
  estimated_pickup_time: 15,
});

const normalizeDeliverySettings = (
  settings: Partial<DeliverySettings>,
  restaurantId: string,
): DeliverySettings => ({
  ...createDefaultDeliverySettings(restaurantId),
  ...settings,
  restaurant_id: restaurantId,
  pickup_enabled: settings.pickup_enabled ?? true,
  delivery_enabled: settings.delivery_enabled ?? true,
  dine_in_enabled: settings.dine_in_enabled ?? false,
  dine_in_verification_mode: normalizeDineInVerificationMode(settings.dine_in_verification_mode),
  min_order_amount: settings.min_order_amount ?? 0,
  delivery_fee: settings.delivery_fee ?? 0,
  estimated_delivery_time: settings.estimated_delivery_time ?? 30,
  estimated_pickup_time: settings.estimated_pickup_time ?? 15,
});

export async function getDeliverySettings(
  restaurantId: string,
): Promise<DeliverySettings | null> {
  if (!restaurantId) {
    throw new Error("restaurant_id requis pour charger les modes de commande");
  }

  const { data, error } = await supabase
    .from("delivery_settings")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (error) {
    logger.error("Erreur lors de la récupération des paramètres de livraison", {
      error,
      restaurantId,
    });
    throw error;
  }

  return data
    ? normalizeDeliverySettings(data as Partial<DeliverySettings>, restaurantId)
    : null;
}

export async function getDeliverySettingsWithDefaults(
  restaurantId: string,
): Promise<DeliverySettings> {
  return (
    (await getDeliverySettings(restaurantId)) ??
    createDefaultDeliverySettings(restaurantId)
  );
}

export async function updateDeliverySettings(
  settings: DeliverySettings,
  restaurantId: string,
): Promise<DeliverySettings> {
  if (!restaurantId || settings.restaurant_id !== restaurantId) {
    throw new Error("Restaurant invalide pour les modes de commande");
  }
  if (!DINE_IN_VERIFICATION_MODES.some((mode) => mode.value === settings.dine_in_verification_mode)) {
    throw new Error("Mode de validation sur place invalide");
  }

  const payload = {
    restaurant_id: restaurantId,
    pickup_enabled: settings.pickup_enabled,
    delivery_enabled: settings.delivery_enabled,
    dine_in_enabled: settings.dine_in_enabled,
    dine_in_verification_mode: settings.dine_in_verification_mode,
    min_order_amount: settings.min_order_amount,
    delivery_fee: settings.delivery_fee,
    estimated_delivery_time: settings.estimated_delivery_time,
    estimated_pickup_time: settings.estimated_pickup_time,
  };

  const request = settings.id
    ? supabase
        .from("delivery_settings")
        .update(payload)
        .eq("id", settings.id)
        .eq("restaurant_id", restaurantId)
    : supabase
        .from("delivery_settings")
        .upsert(payload, { onConflict: "restaurant_id" });

  const { data, error } = await request.select("*").single();

  if (error) {
    logger.error("Erreur lors de la sauvegarde des paramètres de livraison", {
      error,
      restaurantId,
    });
    throw error;
  }

  return normalizeDeliverySettings(data as Partial<DeliverySettings>, restaurantId);
}
