import * as z from "zod";
import { CartItem } from "@/components/order/OrderItem";
import { orderFormSchema } from "@/schemas/forms";

export { orderFormSchema };
export type OrderFormValues = z.infer<typeof orderFormSchema>;

export const validateCart = (cartItems: CartItem[]) => {
  if (cartItems.length === 0) {
    return { isValid: false, message: "Ajoutez un plat au panier." };
  }
  
  const total = cartItems.reduce((sum, item) => sum + (item.item.price * item.quantity), 0);
  if (total <= 0) {
    return { isValid: false, message: "Vérifiez le montant du panier." };
  }
  
  return { isValid: true, message: "" };
};
