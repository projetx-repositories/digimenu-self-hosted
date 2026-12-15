import type { Json } from "@/integrations/supabase/types";
import type { ClientThemeId } from "@/features/client-theme/catalog";
import type { ClientThemeSettings } from "@/features/client-theme/settings";
import type { OpeningHours } from "@/features/restaurant-public-info/openingHours";

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  phone?: string | null;
  phone_regex?: string | null;
  address?: string | null;
  contact_email?: string | null;
  opening_hours?: OpeningHours | Record<string, Json> | null;
  facebook_url?: string | null;
  instagram_url?: string | null;
  google_maps_url?: string | null;
  currency?: string | null;
  custom_domain?: string | null;
  logo_url?: string | null;
  cover_image_url?: string | null;
  is_published: boolean;
  theme_primary_color?: string | null;
  theme_secondary_color?: string | null;
  theme_background_color?: string | null;
  theme_text_color?: string | null;
  theme_font_heading?: string | null;
  theme_font_body?: string | null;
  theme_card_radius?: 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full' | null;
  theme_button_style?: 'rounded' | 'square' | 'pill' | null;
  client_theme_id?: ClientThemeId | null;
  client_theme_settings?: ClientThemeSettings | null;
  created_at?: string;
  updated_at?: string;
}

export interface RestaurantMember {
  id: string;
  restaurant_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'staff';
  created_at?: string;
  restaurant?: Restaurant;
}

