-- Canonical RLS model. All legacy policies are removed before the new model is installed.

DO $$
DECLARE
  policy_record record;
BEGIN
  FOR policy_record IN
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = ANY (ARRAY[
        'admins', 'restaurants', 'restaurant_members', 'categories',
        'delivery_settings', 'menu_items', 'variants', 'menu_item_variants',
        'tables', 'orders', 'order_items', 'security_audit_log', 'request_rate_limits'
      ])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_record.policyname, policy_record.tablename);
  END LOOP;
END;
$$;

-- The original production schema exposed a one-argument overload. The new
-- helper accepts an optional role list, so keeping both makes one-argument
-- calls ambiguous. Policies depending on the legacy overload were removed
-- above, which makes it safe to drop here.
DROP FUNCTION IF EXISTS public.is_restaurant_member(uuid);

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_item_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_rate_limits ENABLE ROW LEVEL SECURITY;

-- Restaurants are publicly readable only when published. Members can also read their own tenant.
CREATE POLICY restaurants_select ON public.restaurants
FOR SELECT TO anon, authenticated
USING (is_published OR public.is_restaurant_member(id));

CREATE POLICY restaurants_update ON public.restaurants
FOR UPDATE TO authenticated
USING (public.can_manage_restaurant(id))
WITH CHECK (public.can_manage_restaurant(id));

CREATE POLICY restaurants_delete ON public.restaurants
FOR DELETE TO authenticated
USING (public.is_restaurant_owner(id));

-- Restaurant creation and first owner membership are only available through
-- create_restaurant_for_current_user(), which is atomic and SECURITY DEFINER.
CREATE POLICY restaurant_members_select ON public.restaurant_members
FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.is_restaurant_member(restaurant_id));

CREATE POLICY restaurant_members_update ON public.restaurant_members
FOR UPDATE TO authenticated
USING (public.is_restaurant_owner(restaurant_id))
WITH CHECK (
  public.is_restaurant_owner(restaurant_id)
  AND role IN ('owner', 'admin', 'staff')
);

CREATE POLICY restaurant_members_delete ON public.restaurant_members
FOR DELETE TO authenticated
USING (
  public.is_restaurant_owner(restaurant_id)
  AND user_id <> auth.uid()
);

-- Legacy super-admin registry. Regular tenant admins cannot promote themselves.
CREATE POLICY admins_select ON public.admins
FOR SELECT TO authenticated
USING (public.is_legacy_super_admin());
CREATE POLICY admins_insert ON public.admins
FOR INSERT TO authenticated
WITH CHECK (public.is_legacy_super_admin());
CREATE POLICY admins_update ON public.admins
FOR UPDATE TO authenticated
USING (public.is_legacy_super_admin())
WITH CHECK (public.is_legacy_super_admin());
CREATE POLICY admins_delete ON public.admins
FOR DELETE TO authenticated
USING (public.is_legacy_super_admin());

CREATE POLICY categories_select ON public.categories
FOR SELECT TO anon, authenticated
USING (
  public.is_restaurant_member(restaurant_id)
  OR (
    is_active
    AND EXISTS (
      SELECT 1 FROM public.restaurants r
      WHERE r.id = categories.restaurant_id AND r.is_published
    )
  )
);
CREATE POLICY categories_insert ON public.categories
FOR INSERT TO authenticated
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY categories_update ON public.categories
FOR UPDATE TO authenticated
USING (public.can_manage_restaurant(restaurant_id))
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY categories_delete ON public.categories
FOR DELETE TO authenticated
USING (public.can_manage_restaurant(restaurant_id));

CREATE POLICY delivery_settings_select ON public.delivery_settings
FOR SELECT TO anon, authenticated
USING (
  public.is_restaurant_member(restaurant_id)
  OR EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = delivery_settings.restaurant_id AND r.is_published
  )
);
CREATE POLICY delivery_settings_insert ON public.delivery_settings
FOR INSERT TO authenticated
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY delivery_settings_update ON public.delivery_settings
FOR UPDATE TO authenticated
USING (public.can_manage_restaurant(restaurant_id))
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY delivery_settings_delete ON public.delivery_settings
FOR DELETE TO authenticated
USING (public.is_restaurant_owner(restaurant_id));

CREATE POLICY menu_items_select ON public.menu_items
FOR SELECT TO anon, authenticated
USING (
  public.is_restaurant_member(restaurant_id)
  OR (
    is_available
    AND EXISTS (
      SELECT 1 FROM public.restaurants r
      WHERE r.id = menu_items.restaurant_id AND r.is_published
    )
  )
);
CREATE POLICY menu_items_insert ON public.menu_items
FOR INSERT TO authenticated
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY menu_items_update ON public.menu_items
FOR UPDATE TO authenticated
USING (public.can_manage_restaurant(restaurant_id))
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY menu_items_delete ON public.menu_items
FOR DELETE TO authenticated
USING (public.can_manage_restaurant(restaurant_id));

CREATE POLICY variants_select ON public.variants
FOR SELECT TO anon, authenticated
USING (
  public.is_restaurant_member(restaurant_id)
  OR EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = variants.restaurant_id AND r.is_published
  )
);
CREATE POLICY variants_insert ON public.variants
FOR INSERT TO authenticated
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY variants_update ON public.variants
FOR UPDATE TO authenticated
USING (public.can_manage_restaurant(restaurant_id))
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY variants_delete ON public.variants
FOR DELETE TO authenticated
USING (public.can_manage_restaurant(restaurant_id));

CREATE POLICY menu_item_variants_select ON public.menu_item_variants
FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.id = menu_item_variants.menu_item_id
      AND (
        public.is_restaurant_member(item.restaurant_id)
        OR (
          item.is_available
          AND EXISTS (
            SELECT 1 FROM public.restaurants r
            WHERE r.id = item.restaurant_id AND r.is_published
          )
        )
      )
  )
);
CREATE POLICY menu_item_variants_insert ON public.menu_item_variants
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    JOIN public.variants variant ON variant.id = menu_item_variants.variant_id
    WHERE item.id = menu_item_variants.menu_item_id
      AND item.restaurant_id = variant.restaurant_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
);
CREATE POLICY menu_item_variants_update ON public.menu_item_variants
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.id = menu_item_variants.menu_item_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    JOIN public.variants variant ON variant.id = menu_item_variants.variant_id
    WHERE item.id = menu_item_variants.menu_item_id
      AND item.restaurant_id = variant.restaurant_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
);
CREATE POLICY menu_item_variants_delete ON public.menu_item_variants
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.id = menu_item_variants.menu_item_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
);

CREATE POLICY tables_select ON public.tables
FOR SELECT TO anon, authenticated
USING (
  public.is_restaurant_member(restaurant_id)
  OR (
    is_active
    AND EXISTS (
      SELECT 1 FROM public.restaurants r
      WHERE r.id = tables.restaurant_id AND r.is_published
    )
  )
);
CREATE POLICY tables_insert ON public.tables
FOR INSERT TO authenticated
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY tables_update ON public.tables
FOR UPDATE TO authenticated
USING (public.can_manage_restaurant(restaurant_id))
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY tables_delete ON public.tables
FOR DELETE TO authenticated
USING (public.can_manage_restaurant(restaurant_id));

-- Customers create orders only through create_order_atomic().
CREATE POLICY orders_select ON public.orders
FOR SELECT TO authenticated
USING (
  client_id = auth.uid()
  OR public.is_restaurant_member(restaurant_id)
);
CREATE POLICY orders_update ON public.orders
FOR UPDATE TO authenticated
USING (public.can_manage_restaurant(restaurant_id))
WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY orders_delete ON public.orders
FOR DELETE TO authenticated
USING (public.can_manage_restaurant(restaurant_id));

CREATE POLICY order_items_select ON public.order_items
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders order_record
    WHERE order_record.id = order_items.order_id
      AND (
        order_record.client_id = auth.uid()
        OR public.is_restaurant_member(order_record.restaurant_id)
      )
  )
);
CREATE POLICY order_items_update ON public.order_items
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders order_record
    WHERE order_record.id = order_items.order_id
      AND public.can_manage_restaurant(order_record.restaurant_id)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.orders order_record
    WHERE order_record.id = order_items.order_id
      AND public.can_manage_restaurant(order_record.restaurant_id)
  )
);
CREATE POLICY order_items_delete ON public.order_items
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders order_record
    WHERE order_record.id = order_items.order_id
      AND public.can_manage_restaurant(order_record.restaurant_id)
  )
);

CREATE POLICY security_audit_log_select ON public.security_audit_log
FOR SELECT TO authenticated
USING (
  public.is_legacy_super_admin()
  OR (restaurant_id IS NOT NULL AND public.is_restaurant_owner(restaurant_id))
);

-- request_rate_limits intentionally has no client policy. Only SECURITY DEFINER
-- functions and the service role can access it.
