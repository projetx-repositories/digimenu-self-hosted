-- Backfill legacy rows into a default tenant only when legacy orphan data exists
-- or when explicit demo installation is requested via `SET app.install_demo_data = 'true'`.
-- Fresh production / self-hosted instances remain completely free of demo tenants.

DO $$
DECLARE
  has_legacy_orphans boolean;
  should_install_demo boolean := coalesce(current_setting('app.install_demo_data', true), 'false') = 'true';
  default_restaurant_id uuid;
BEGIN
  SELECT (
    EXISTS (SELECT 1 FROM public.categories WHERE restaurant_id IS NULL)
    OR EXISTS (SELECT 1 FROM public.delivery_settings WHERE restaurant_id IS NULL)
    OR EXISTS (SELECT 1 FROM public.menu_items WHERE restaurant_id IS NULL)
    OR EXISTS (SELECT 1 FROM public.variants WHERE restaurant_id IS NULL)
    OR EXISTS (SELECT 1 FROM public.tables WHERE restaurant_id IS NULL)
    OR EXISTS (SELECT 1 FROM public.orders WHERE restaurant_id IS NULL)
  ) INTO has_legacy_orphans;

  IF has_legacy_orphans OR should_install_demo THEN
    INSERT INTO public.restaurants (
      name, slug, description, currency, is_published
    )
    VALUES (
      'La Sapidite',
      'sapidite',
      'Restaurant de specialites congolaises et grillades au feu de bois a Brazzaville.',
      'FCFA',
      true
    )
    ON CONFLICT (slug) DO UPDATE
    SET is_published = true,
        updated_at = now()
    RETURNING id INTO default_restaurant_id;

    UPDATE public.categories SET restaurant_id = default_restaurant_id WHERE restaurant_id IS NULL;
    UPDATE public.delivery_settings SET restaurant_id = default_restaurant_id WHERE restaurant_id IS NULL;
    UPDATE public.menu_items SET restaurant_id = default_restaurant_id WHERE restaurant_id IS NULL;
    UPDATE public.variants SET restaurant_id = default_restaurant_id WHERE restaurant_id IS NULL;
    UPDATE public.tables SET restaurant_id = default_restaurant_id WHERE restaurant_id IS NULL;
    UPDATE public.orders SET restaurant_id = default_restaurant_id WHERE restaurant_id IS NULL;

    INSERT INTO public.restaurant_members (restaurant_id, user_id, role)
    SELECT default_restaurant_id, admin_record.id, 'owner'
    FROM public.admins admin_record
    ON CONFLICT (restaurant_id, user_id) DO NOTHING;

    INSERT INTO public.delivery_settings (restaurant_id)
    SELECT default_restaurant_id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.delivery_settings
      WHERE restaurant_id = default_restaurant_id
    );
  END IF;
END;
$$;

ALTER TABLE public.categories ALTER COLUMN restaurant_id SET NOT NULL;
ALTER TABLE public.delivery_settings ALTER COLUMN restaurant_id SET NOT NULL;
ALTER TABLE public.menu_items ALTER COLUMN restaurant_id SET NOT NULL;
ALTER TABLE public.variants ALTER COLUMN restaurant_id SET NOT NULL;
ALTER TABLE public.tables ALTER COLUMN restaurant_id SET NOT NULL;
ALTER TABLE public.orders ALTER COLUMN restaurant_id SET NOT NULL;

ALTER TABLE public.tables DROP CONSTRAINT IF EXISTS tables_number_key;
CREATE UNIQUE INDEX IF NOT EXISTS tables_restaurant_number_key
ON public.tables(restaurant_id, number);

DELETE FROM public.delivery_settings duplicate
USING public.delivery_settings keeper
WHERE duplicate.restaurant_id = keeper.restaurant_id
  AND duplicate.id > keeper.id;

CREATE UNIQUE INDEX IF NOT EXISTS delivery_settings_restaurant_key
ON public.delivery_settings(restaurant_id);

-- Demo catalog entries below only insert rows if the 'sapidite' demo restaurant exists.
INSERT INTO public.categories (restaurant_id, name, display_order)
SELECT restaurant.id, seed.name, seed.display_order
FROM public.restaurants restaurant
CROSS JOIN (
  VALUES
    ('Grillades', 10),
    ('Poissons et Maboke', 20),
    ('Plats traditionnels', 30),
    ('Boissons maison', 40)
) AS seed(name, display_order)
WHERE restaurant.slug = 'sapidite'
  AND NOT EXISTS (
    SELECT 1 FROM public.categories category
    WHERE category.restaurant_id = restaurant.id
      AND lower(category.name) = lower(seed.name)
  );

INSERT INTO public.variants (restaurant_id, name, price, category)
SELECT restaurant.id, seed.name, seed.price, seed.category
FROM public.restaurants restaurant
CROSS JOIN (
  VALUES
    ('Chikwangue', 1000, 'Accompagnement'),
    ('Riz blanc', 1000, 'Accompagnement'),
    ('Frites de plantain', 1500, 'Accompagnement'),
    ('Frites maison', 1500, 'Accompagnement'),
    ('Foufou', 1000, 'Accompagnement'),
    ('Haricots mijotes', 1000, 'Accompagnement'),
    ('Aubergines sautees', 1000, 'Accompagnement'),
    ('Saka-saka', 1500, 'Accompagnement'),
    ('Pondu', 1500, 'Accompagnement'),
    ('Pili-pili maison', 300, 'Sauce')
) AS seed(name, price, category)
WHERE restaurant.slug = 'sapidite'
  AND NOT EXISTS (
    SELECT 1 FROM public.variants variant
    WHERE variant.restaurant_id = restaurant.id
      AND lower(variant.name) = lower(seed.name)
      AND lower(variant.category) = lower(seed.category)
  );

INSERT INTO public.menu_items (
  restaurant_id, category_id, name, description, price, is_available, is_signature
)
SELECT
  restaurant.id,
  category.id,
  seed.name,
  seed.description,
  seed.price,
  true,
  seed.is_signature
FROM public.restaurants restaurant
JOIN public.categories category ON category.restaurant_id = restaurant.id
JOIN (
  VALUES
    ('Poulet braise entier', 'Poulet marine aux epices et braise a la congolaise.', 8500, 'Grillades', true),
    ('Demi-poulet braise', 'Version plus legere du classique braise.', 5000, 'Grillades', false),
    ('Brochettes de boeuf', 'Brochettes tendres au feu de bois.', 4500, 'Grillades', false),
    ('Travers de porc braises', 'Travers carameles au grill, ail, gingembre et piment.', 9000, 'Grillades', false),
    ('Capitaine braise', 'Poisson capitaine grille, classique des ngandas.', 9500, 'Poissons et Maboke', true),
    ('Maboke de capitaine', 'Poisson capitaine cuit en papillote.', 9000, 'Poissons et Maboke', true),
    ('Silure braise', 'Silure grille et sauce pimentee maison.', 8500, 'Poissons et Maboke', false),
    ('Missala sautees du Niari', 'Grosses crevettes de riviere sautees.', 12000, 'Poissons et Maboke', true),
    ('Saka-saka au poisson fume', 'Feuilles de manioc pilees et poisson fume.', 7000, 'Plats traditionnels', true),
    ('Pondu au boeuf fume', 'Pondu traditionnel accompagne de boeuf fume.', 7500, 'Plats traditionnels', false),
    ('Makayabu sauce tomate', 'Morue salee en sauce tomate.', 6500, 'Plats traditionnels', false),
    ('Poulet sauce graine', 'Poulet mijote dans une sauce graine onctueuse.', 8000, 'Plats traditionnels', false),
    ('Jus de bissap maison', 'Boisson fraiche a base d hibiscus.', 1500, 'Boissons maison', false),
    ('Jus de gingembre maison', 'Jus frais au gingembre.', 1500, 'Boissons maison', false),
    ('Jus de baobab maison', 'Boisson onctueuse au fruit du baobab.', 1800, 'Boissons maison', false)
) AS seed(name, description, price, category_name, is_signature)
  ON lower(category.name) = lower(seed.category_name)
WHERE restaurant.slug = 'sapidite'
  AND NOT EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.restaurant_id = restaurant.id
      AND lower(item.name) = lower(seed.name)
  );

INSERT INTO public.menu_item_variants (menu_item_id, variant_id, is_required, display_order)
SELECT item.id, variant.id, false, seed.display_order
FROM public.restaurants restaurant
JOIN public.menu_items item ON item.restaurant_id = restaurant.id
JOIN public.categories category ON category.id = item.category_id
CROSS JOIN (
  VALUES
    ('Chikwangue', 1),
    ('Riz blanc', 2),
    ('Frites de plantain', 3),
    ('Frites maison', 4),
    ('Foufou', 5),
    ('Haricots mijotes', 6),
    ('Aubergines sautees', 7),
    ('Saka-saka', 8),
    ('Pondu', 9),
    ('Pili-pili maison', 10)
) AS seed(variant_name, display_order)
JOIN public.variants variant
  ON variant.restaurant_id = restaurant.id
 AND lower(variant.name) = lower(seed.variant_name)
WHERE restaurant.slug = 'sapidite'
  AND lower(category.name) IN ('grillades', 'poissons et maboke', 'plats traditionnels')
  AND NOT EXISTS (
    SELECT 1 FROM public.menu_item_variants link
    WHERE link.menu_item_id = item.id AND link.variant_id = variant.id
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER TABLE public.orders REPLICA IDENTITY FULL;
    ALTER TABLE public.order_items REPLICA IDENTITY FULL;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'order_items'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
    END IF;
  END IF;
END;
$$;
