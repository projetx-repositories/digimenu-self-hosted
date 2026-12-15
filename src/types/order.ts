
import { SelectedVariant } from "./variant";

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  description?: string;
  selectedVariants?: SelectedVariant[];
}

export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed' | 'cancelled';

export interface Order {
  id: string;
  restaurant_id?: string;
  clientId?: string;
  customerName: string;
  customerPhone: string;
  address?: string;
  pickupTime?: string;
  createdAt: string | Date;
  notes?: string;
  status: OrderStatus;
  total: number;
  subtotal?: number;
  discountAmount?: number;
  couponCode?: string;
  items: OrderItem[];
  delivery_method?: 'pickup' | 'delivery' | 'dine_in'; // Ajout du mode de livraison
  table_number?: string; // Ajout du numéro de table
  dine_in_approval_status?: 'pending' | 'approved' | 'rejected' | null;
}
