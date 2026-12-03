-- Sapidite SaaS - canonical multi-tenant schema.
-- This migration supports both a fresh database and an upgrade from the legacy schema.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.restaurants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  phone text,
  address text,
  currency text NOT NULL DEFAULT 'FCFA',
  logo_url text,
  cover_image_url text,
  is_published boolean NOT NULL DEFAULT false,
  theme_primary_color text NOT NULL DEFAULT '#D4A574',
  theme_secondary_color text NOT NULL DEFAULT '#8B6F47',
  theme_background_color text NOT NULL DEFAULT '#F5F1E8',
  theme_text_color text NOT NULL DEFAULT '#2C2416',
  theme_font_heading text NOT NULL DEFAULT '''Playfair Display'', serif',
  theme_font_body text NOT NULL DEFAULT '''Poppins'', sans-serif',
  theme_card_radius text NOT NULL DEFAULT 'lg',
  theme_button_style text NOT NULL DEFAULT 'rounded',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurants_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  CONSTRAINT restaurants_card_radius_check CHECK (theme_card_radius IN ('none', 'sm', 'md', 'lg', 'xl', 'full')),
  CONSTRAINT restaurants_button_style_check CHECK (theme_button_style IN ('rounded', 'square', 'pill'))
);

CREATE TABLE IF NOT EXISTS public.admins (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  is_super_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.restaurant_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'staff',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurant_members_role_check CHECK (role IN ('owner', 'admin', 'staff')),
  CONSTRAINT restaurant_members_restaurant_user_key UNIQUE (restaurant_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT categories_display_order_check CHECK (display_order >= 0)
);

CREATE TABLE IF NOT EXISTS public.delivery_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE,
  pickup_enabled boolean NOT NULL DEFAULT true,
  delivery_enabled boolean NOT NULL DEFAULT true,
  dine_in_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  price integer NOT NULL DEFAULT 0,
  image_url text,
  is_available boolean NOT NULL DEFAULT true,
  is_signature boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT menu_items_price_check CHECK (price >= 0)
);

CREATE TABLE IF NOT EXISTS public.variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name text NOT NULL,
  price integer NOT NULL DEFAULT 0,
  category text NOT NULL DEFAULT 'Accompagnement',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT variants_price_check CHECK (price >= 0)
);

CREATE TABLE IF NOT EXISTS public.menu_item_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES public.variants(id) ON DELETE CASCADE,
  is_required boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT menu_item_variants_unique UNIQUE (menu_item_id, variant_id),
  CONSTRAINT menu_item_variants_display_order_check CHECK (display_order >= 0)
);

CREATE TABLE IF NOT EXISTS public.tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE,
  number text NOT NULL,
  name text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  client_id uuid NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  address text,
  notes text,
  status text NOT NULL DEFAULT 'pending',
  total integer NOT NULL,
  delivery_method text NOT NULL,
  table_number text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_status_check CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
  CONSTRAINT orders_delivery_method_check CHECK (delivery_method IN ('pickup', 'delivery', 'dine_in')),
  CONSTRAINT orders_total_check CHECK (total >= 0),
  CONSTRAINT orders_phone_check CHECK (customer_phone ~ '^\+24206[0-9]{7}$')
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES public.menu_items(id) ON DELETE SET NULL,
  menu_item_name text NOT NULL,
  price integer NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  selected_variants jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT order_items_price_check CHECK (price >= 0),
  CONSTRAINT order_items_quantity_check CHECK (quantity > 0),
  CONSTRAINT order_items_selected_variants_check CHECK (jsonb_typeof(selected_variants) = 'array')
);

CREATE TABLE IF NOT EXISTS public.security_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE SET NULL,
  user_id uuid,
  event_data jsonb,
  severity text NOT NULL DEFAULT 'INFO',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT security_audit_log_severity_check CHECK (severity IN ('INFO', 'WARN', 'ERROR', 'CRITICAL'))
);

CREATE TABLE IF NOT EXISTS public.request_rate_limits (
  identifier text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Upgrade legacy installations to the canonical columns used by the application.
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'FCFA';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS cover_image_url text;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT false;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS theme_primary_color text NOT NULL DEFAULT '#D4A574';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS theme_secondary_color text NOT NULL DEFAULT '#8B6F47';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS theme_background_color text NOT NULL DEFAULT '#F5F1E8';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS theme_text_color text NOT NULL DEFAULT '#2C2416';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS theme_font_heading text NOT NULL DEFAULT '''Playfair Display'', serif';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS theme_font_body text NOT NULL DEFAULT '''Poppins'', sans-serif';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS theme_card_radius text NOT NULL DEFAULT 'lg';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS theme_button_style text NOT NULL DEFAULT 'rounded';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.restaurant_members ADD COLUMN IF NOT EXISTS id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.restaurant_members ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'staff';
ALTER TABLE public.restaurant_members ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.restaurant_members ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.delivery_settings ADD COLUMN IF NOT EXISTS restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE;
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE;
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS is_available boolean NOT NULL DEFAULT true;
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS is_signature boolean NOT NULL DEFAULT false;
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.variants ADD COLUMN IF NOT EXISTS restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE;
ALTER TABLE public.variants ADD COLUMN IF NOT EXISTS price integer NOT NULL DEFAULT 0;
ALTER TABLE public.variants ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Accompagnement';
ALTER TABLE public.variants ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.menu_item_variants ADD COLUMN IF NOT EXISTS is_required boolean NOT NULL DEFAULT false;
ALTER TABLE public.menu_item_variants ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0;
ALTER TABLE public.menu_item_variants ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.tables ADD COLUMN IF NOT EXISTS restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE RESTRICT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.security_audit_log ADD COLUMN IF NOT EXISTS restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE SET NULL;

ALTER TABLE public.restaurants DROP CONSTRAINT IF EXISTS restaurants_slug_format;
ALTER TABLE public.restaurants ADD CONSTRAINT restaurants_slug_format
  CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$');
ALTER TABLE public.restaurants DROP CONSTRAINT IF EXISTS restaurants_card_radius_check;
ALTER TABLE public.restaurants ADD CONSTRAINT restaurants_card_radius_check
  CHECK (theme_card_radius IN ('none', 'sm', 'md', 'lg', 'xl', 'full'));
ALTER TABLE public.restaurants DROP CONSTRAINT IF EXISTS restaurants_button_style_check;
ALTER TABLE public.restaurants ADD CONSTRAINT restaurants_button_style_check
  CHECK (theme_button_style IN ('rounded', 'square', 'pill'));
ALTER TABLE public.restaurant_members DROP CONSTRAINT IF EXISTS restaurant_members_role_check;
UPDATE public.restaurant_members SET role = 'admin' WHERE role = 'manager';
UPDATE public.restaurant_members SET role = 'staff' WHERE role = 'editor';
ALTER TABLE public.restaurant_members ADD CONSTRAINT restaurant_members_role_check
  CHECK (role IN ('owner', 'admin', 'staff'));
ALTER TABLE public.variants DROP CONSTRAINT IF EXISTS variants_price_check;
ALTER TABLE public.variants ADD CONSTRAINT variants_price_check
  CHECK (price >= 0);
ALTER TABLE public.menu_item_variants DROP CONSTRAINT IF EXISTS menu_item_variants_display_order_check;
ALTER TABLE public.menu_item_variants ADD CONSTRAINT menu_item_variants_display_order_check
  CHECK (display_order >= 0);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'categories' AND column_name = 'order') THEN
    EXECUTE 'UPDATE public.categories SET display_order = "order" WHERE display_order = 0';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'image') THEN
    EXECUTE 'UPDATE public.menu_items SET image_url = image WHERE image_url IS NULL';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'menu_items' AND column_name = 'active') THEN
    EXECUTE 'UPDATE public.menu_items SET is_available = COALESCE(active, true)';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS restaurants_slug_uidx ON public.restaurants(slug);
CREATE INDEX IF NOT EXISTS idx_restaurant_members_user ON public.restaurant_members(user_id);
CREATE INDEX IF NOT EXISTS idx_restaurant_members_restaurant ON public.restaurant_members(restaurant_id);
CREATE UNIQUE INDEX IF NOT EXISTS restaurant_members_restaurant_user_uidx
ON public.restaurant_members(restaurant_id, user_id);
CREATE INDEX IF NOT EXISTS idx_categories_restaurant_order ON public.categories(restaurant_id, display_order);
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant_category ON public.menu_items(restaurant_id, category_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_public ON public.menu_items(restaurant_id, is_available);
CREATE INDEX IF NOT EXISTS idx_variants_restaurant ON public.variants(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_item_variants_item ON public.menu_item_variants(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_menu_item_variants_variant ON public.menu_item_variants(variant_id);
CREATE INDEX IF NOT EXISTS idx_tables_restaurant_active ON public.tables(restaurant_id, is_active);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant_created ON public.orders(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_client ON public.orders(client_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(restaurant_id, status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_audit_restaurant_created ON public.security_audit_log(restaurant_id, created_at DESC);

DROP TRIGGER IF EXISTS restaurants_updated_at ON public.restaurants;
CREATE TRIGGER restaurants_updated_at BEFORE UPDATE ON public.restaurants
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS restaurant_members_updated_at ON public.restaurant_members;
CREATE TRIGGER restaurant_members_updated_at BEFORE UPDATE ON public.restaurant_members
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS categories_updated_at ON public.categories;
CREATE TRIGGER categories_updated_at BEFORE UPDATE ON public.categories
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS delivery_settings_updated_at ON public.delivery_settings;
DROP TRIGGER IF EXISTS update_delivery_settings_updated_at ON public.delivery_settings;
CREATE TRIGGER delivery_settings_updated_at BEFORE UPDATE ON public.delivery_settings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS menu_items_updated_at ON public.menu_items;
CREATE TRIGGER menu_items_updated_at BEFORE UPDATE ON public.menu_items
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS variants_updated_at ON public.variants;
CREATE TRIGGER variants_updated_at BEFORE UPDATE ON public.variants
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS tables_updated_at ON public.tables;
DROP TRIGGER IF EXISTS update_tables_updated_at ON public.tables;
CREATE TRIGGER tables_updated_at BEFORE UPDATE ON public.tables
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS orders_updated_at ON public.orders;
CREATE TRIGGER orders_updated_at BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
