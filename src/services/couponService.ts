import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { authService } from "./authService";

export type RestaurantCoupon = Database["public"]["Tables"]["restaurant_coupons"]["Row"];
export type CouponDraft = Pick<RestaurantCoupon,
  "code" | "discount_type" | "discount_value" | "minimum_total" | "max_uses" |
  "starts_at" | "ends_at" | "is_active" | "max_uses_per_customer" |
  "allowed_delivery_methods" | "eligible_menu_item_ids" | "eligible_category_ids" |
  "valid_weekdays" | "daily_start_time" | "daily_end_time" | "time_zone">;

export async function listCoupons(restaurantId: string): Promise<RestaurantCoupon[]> {
  const { data, error } = await supabase.from("restaurant_coupons")
    .select("*").eq("restaurant_id", restaurantId).order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function saveCoupon(restaurantId: string, draft: CouponDraft, id?: string): Promise<void> {
  const payload = { ...draft, code: draft.code.trim().toUpperCase(), updated_at: new Date().toISOString() };
  if (id) {
    const { data, error } = await supabase.from("restaurant_coupons").update(payload)
      .eq("id", id).eq("restaurant_id", restaurantId).select("id").single();
    if (error || !data) throw error ?? new Error("Code promo introuvable");
  } else {
    const { error } = await supabase.from("restaurant_coupons")
      .insert({ ...payload, restaurant_id: restaurantId });
    if (error) throw error;
  }
}

export async function deleteCoupon(restaurantId: string, id: string): Promise<void> {
  const { data, error } = await supabase.from("restaurant_coupons").delete()
    .eq("id", id).eq("restaurant_id", restaurantId).eq("used_count", 0).select("id").single();
  if (error || !data) throw error ?? new Error("Ce code a déjà été utilisé. Désactivez-le.");
}

export async function quoteCoupon(
  restaurantId: string, code: string, subtotal: number,
  deliveryMethod: "pickup" | "delivery" | "dine_in", customerPhone: string, menuItemIds: string[],
) {
  await authService.ensureAnonymousSession();
  const { data, error } = await supabase.rpc("quote_order_coupon", {
    p_restaurant_id: restaurantId,
    p_code: code.trim().toUpperCase(),
    p_subtotal: subtotal,
    p_delivery_method: deliveryMethod,
    p_customer_phone: customerPhone,
    p_menu_item_ids: menuItemIds,
  }).single();
  if (error || !data) throw error ?? new Error("Code promo invalide");
  return data;
}
