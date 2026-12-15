import { supabase } from "@/integrations/supabase/client";
import { CartItem } from "@/components/order/OrderItem";
import { authService } from "./authService";
import { validateAndSanitizeOrderData } from "@/utils/inputSanitization";
import { handleOrderCreationError } from "@/utils/errorHandler";
import { checkFormSubmissionLimit } from "@/utils/rateLimiting";
import { logger } from "@/utils/logger";
import { formatCustomerPhone, validateCustomerPhone } from "@/utils/validators";
import { saveOrderToLocalStorage } from "@/utils/orderUtils";
import type { Order } from "@/types/order";

type CreateOrderRpcPayload = {
  menu_item_id: string;
  quantity: number;
  variant_ids: string[];
};

function buildCreateOrderRpcPayload(cartItems: CartItem[]): CreateOrderRpcPayload[] {
  return cartItems.map((cartItem) => {
    if (!cartItem.item.id || cartItem.item.id.trim().length === 0) {
      throw new Error("Article indisponible ou introuvable");
    }

    if (cartItem.quantity <= 0) {
      throw new Error("Quantité invalide détectée dans le panier");
    }

    const variantIds = (cartItem.selectedVariants ?? []).map((variant) => {
      if (!variant.variantId || variant.variantId.trim().length === 0) {
        throw new Error("Variantes invalides pour cet article");
      }
      return variant.variantId;
    });

    return {
      menu_item_id: cartItem.item.id,
      quantity: cartItem.quantity,
      variant_ids: variantIds,
    };
  });
}

export async function createOrder(
  orderData: {
    name: string;
    phone: string;
    address?: string;
    notes?: string;
    clientId: string;
    tableId?: string;
    tableNumber?: string;
    deliveryMethod: "pickup" | "delivery" | "dine_in";
    couponCode?: string;
    expectedTotal?: number;
  },
  cartItems: CartItem[]
): Promise<{ orderId: string }> {
  logger.info("Création commande sécurisée", {
    deliveryMethod: orderData.deliveryMethod,
    itemCount: cartItems.length,
  });

  const rateLimitCheck = checkFormSubmissionLimit("order_creation");
  if (!rateLimitCheck.allowed) {
    const remainingMinutes = Math.ceil((rateLimitCheck.remainingTimeMs || 0) / 60000);
    throw new Error(
      `Trop de tentatives de création de commande. Veuillez attendre ${remainingMinutes} minutes avant de réessayer.`,
    );
  }

  const sanitizedData = validateAndSanitizeOrderData({
    name: orderData.name,
    phone: orderData.phone,
    address: orderData.address,
    notes: orderData.notes,
  });

  if (!sanitizedData.name?.trim() || sanitizedData.name.trim().length < 2) {
    throw new Error("Le nom doit contenir au moins 2 caractères");
  }

  if (!sanitizedData.phone?.trim()) {
    throw new Error("Le numéro de téléphone est requis");
  }

  const formattedPhone = formatCustomerPhone(sanitizedData.phone);
  if (!validateCustomerPhone(formattedPhone)) {
    throw new Error("Format de numéro de téléphone international invalide (ex: +242061234567)");
  }

  if (cartItems.length === 0) {
    throw new Error("Le panier ne peut pas être vide");
  }

  try {
    await authService.ensureAnonymousSession();

    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      throw new Error("Erreur d'authentification. Veuillez rafraîchir la page.");
    }

    if (!session) {
      throw new Error("Session client requise");
    }

    if (session.user.id !== orderData.clientId) {
      throw new Error("Identité client invalide");
    }

    if (orderData.deliveryMethod === "delivery") {
      const normalizedAddress = sanitizedData.address?.trim() ?? "";
      if (normalizedAddress.length < 10) {
        throw new Error("Adresse requise pour la livraison (minimum 10 caractères)");
      }
    }

    if (orderData.deliveryMethod === "dine_in" && !orderData.tableId) {
      throw new Error("Table invalide ou inactive");
    }

    const itemsPayload = buildCreateOrderRpcPayload(cartItems);

    const couponCode = orderData.couponCode?.trim().toUpperCase();
    const rpcArgs = {
        p_client_id: session.user.id,
        p_customer_name: sanitizedData.name.trim(),
        p_customer_phone: formattedPhone,
        p_address: sanitizedData.address?.trim() || null,
        p_notes: sanitizedData.notes?.trim() || null,
        p_delivery_method: orderData.deliveryMethod,
        p_table_id: orderData.tableId || null,
        p_items: itemsPayload,
      };
    const { data, error } = couponCode
      ? await supabase.rpc("create_order_with_coupon_atomic", { ...rpcArgs, p_coupon_code: couponCode, p_expected_total: orderData.expectedTotal }).single()
      : await supabase.rpc("create_order_atomic", rpcArgs).single();

    if (error || !data?.order_id) {
      throw error ?? new Error("Commande sans identifiant");
    }

    const localOrder: Order = {
      id: data.order_id,
      restaurant_id: cartItems[0]?.item.restaurant_id,
      clientId: session.user.id,
      customerName: sanitizedData.name.trim(),
      customerPhone: formattedPhone,
      address: sanitizedData.address?.trim() || undefined,
      notes: sanitizedData.notes?.trim() || undefined,
      status: "pending",
      total: ("total" in data && typeof data.total === "number") ? data.total : cartItems.reduce((total, cartItem) => {
        const variantTotal = (cartItem.selectedVariants ?? []).reduce(
          (sum, variant) => sum + variant.price,
          0,
        );
        return total + ((cartItem.item.price + variantTotal) * cartItem.quantity);
      }, 0),
      discountAmount: "discount_amount" in data && typeof data.discount_amount === "number" ? data.discount_amount : 0,
      couponCode: couponCode || undefined,
      delivery_method: orderData.deliveryMethod,
      table_number: orderData.tableNumber || undefined,
      createdAt: new Date().toISOString(),
      items: cartItems.map(cartItem => ({
        id: `${data.order_id}:${cartItem.item.id}`,
        menuItemId: cartItem.item.id,
        name: cartItem.item.name,
        price: cartItem.item.price,
        quantity: cartItem.quantity,
        description: cartItem.item.description,
        selectedVariants: cartItem.selectedVariants,
      })),
    };
    saveOrderToLocalStorage(localOrder);

    logger.info("Commande créée avec succès via RPC atomique", {
      id: data.order_id,
      deliveryMethod: orderData.deliveryMethod,
    });
    return { orderId: data.order_id };
  } catch (error) {
    logger.error("Erreur création commande sécurisée", { error });

    throw handleOrderCreationError(error);
  }
}
