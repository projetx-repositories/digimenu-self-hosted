import { Order, OrderStatus } from "@/types/order";
import { OrderFromDb, OrderItemFromDb } from "@/types/orderDb";
import { SelectedVariant, SelectedVariantData } from "@/types/variant";

function parseSelectedVariants(rawValue: OrderItemFromDb["selected_variants"]): SelectedVariant[] {
  let parsedValue: unknown = rawValue;

  if (typeof rawValue === "string") {
    try {
      parsedValue = JSON.parse(rawValue);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(parsedValue)) {
    return [];
  }

  return parsedValue.reduce<SelectedVariant[]>((accumulator, variant) => {
    if (!variant || typeof variant !== "object") {
      return accumulator;
    }

    const variantData = variant as Partial<SelectedVariantData> & { variantId?: string };
    const variantId = variantData.variantId ?? variantData.id;
    const price = typeof variantData.price === "number" ? variantData.price : Number.NaN;

    if (
      typeof variantId !== "string" ||
      variantId.length === 0 ||
      typeof variantData.name !== "string" ||
      !Number.isFinite(price)
    ) {
      return accumulator;
    }

    accumulator.push({
      variantId,
      name: variantData.name,
      price,
    });

    return accumulator;
  }, []);
}

// Helper function to map database data to our Order type
export function mapOrderFromDb(order: OrderFromDb): Order {
  const approval = order.dine_in_approval_status;
  return {
    id: order.id,
    clientId: order.client_id,
    customerName: order.customer_name,
    customerPhone: order.customer_phone,
    address: order.address ?? undefined,
    pickupTime: order.pickup_time ?? undefined,
    createdAt: order.created_at,
    notes: order.notes ?? undefined,
    status: order.status as OrderStatus,
    total: order.total,
    subtotal: order.subtotal ?? undefined,
    discountAmount: order.discount_amount ?? undefined,
    couponCode: order.coupon_code ?? undefined,
    delivery_method: order.delivery_method as "pickup" | "delivery" | "dine_in",
    table_number: order.table_number ?? undefined,
    dine_in_approval_status: approval === "approved" || approval === "pending" || approval === "rejected" ? approval : null,
    items:
      order.order_items?.map((item) => ({
        id: item.id,
        menuItemId: item.menu_item_id ?? "",
        name: item.menu_item_name,
        price: item.price,
        quantity: item.quantity,
        description: undefined,
        selectedVariants: parseSelectedVariants(item.selected_variants),
      })) ?? [],
  };
}
