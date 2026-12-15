import type { Json } from "@/integrations/supabase/types";

export interface OrderItemFromDb {
  id: string;
  order_id?: string | null;
  menu_item_id: string | null;
  menu_item_name: string;
  price: number;
  quantity: number;
  selected_variants: Json | string | null;
}

export interface OrderFromDb {
  id: string;
  customer_name: string;
  customer_phone: string;
  address: string | null;
  notes: string | null;
  client_id: string;
  total: number;
  subtotal?: number | null;
  discount_amount?: number;
  coupon_code?: string | null;
  status: string;
  delivery_method: string;
  table_number: string | null;
  dine_in_approval_status?: string | null;
  created_at: string;
  pickup_time?: string | null;
  order_items?: OrderItemFromDb[] | null;
}
