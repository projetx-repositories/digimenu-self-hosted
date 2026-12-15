import { validateCustomerPhone } from "./phoneValidator";

export const DELIVERY_METHODS = ["pickup", "delivery", "dine_in"] as const;

export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];

export interface OrderDataToValidate {
  customer_name: string;
  customer_phone: string;
  total: number;
  delivery_method: string;
}

export function isValidDeliveryMethod(value: string): value is DeliveryMethod {
  return DELIVERY_METHODS.includes(value as DeliveryMethod);
}

export function validateOrderData(orderData: unknown): orderData is OrderDataToValidate {
  if (!orderData || typeof orderData !== "object") {
    return false;
  }

  const candidate = orderData as Partial<OrderDataToValidate>;

  return (
    typeof candidate.customer_name === "string" &&
    candidate.customer_name.trim().length >= 2 &&
    typeof candidate.customer_phone === "string" &&
    validateCustomerPhone(candidate.customer_phone) &&
    typeof candidate.total === "number" &&
    Number.isFinite(candidate.total) &&
    candidate.total >= 0 &&
    typeof candidate.delivery_method === "string" &&
    isValidDeliveryMethod(candidate.delivery_method)
  );
}
