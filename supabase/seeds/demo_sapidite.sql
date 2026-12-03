-- Optional standalone demo seed for development, QA, or demo self-hosted deployments.
-- Execute only when INSTALL_DEMO_DATA=true.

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
    updated_at = now();

INSERT INTO public.delivery_settings (restaurant_id)
SELECT restaurant.id
FROM public.restaurants restaurant
WHERE restaurant.slug = 'sapidite'
  AND NOT EXISTS (
    SELECT 1 FROM public.delivery_settings ds
    WHERE ds.restaurant_id = restaurant.id
  );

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
  restaurant_id, category_id, name, description, price, image_url, is_available, is_signature
)
SELECT
  restaurant.id,
  category.id,
  seed.name,
  seed.description,
  seed.price,
  seed.image_url,
  true,
  seed.is_signature
FROM public.restaurants restaurant
JOIN public.categories category ON category.restaurant_id = restaurant.id
JOIN (
  VALUES
    ('Poulet braise entier', 'Poulet marine aux epices et braise a la congolaise.', 8500, 'Grillades', '/images/demo/sapidite/poulet-braise-entier.png', true),
    ('Demi-poulet braise', 'Version plus legere du classique braise.', 5000, 'Grillades', '/images/demo/sapidite/demi-poulet-braise.png', false),
    ('Brochettes de boeuf', 'Brochettes tendres au feu de bois.', 4500, 'Grillades', '/images/demo/sapidite/brochettes-boeuf.png', false),
    ('Travers de porc braises', 'Travers carameles au grill, ail, gingembre et piment.', 9000, 'Grillades', '/images/demo/sapidite/travers-porc-braises.png', false),
    ('Capitaine braise', 'Poisson capitaine grille, classique des ngandas.', 9500, 'Poissons et Maboke', '/images/demo/sapidite/capitaine-braise.png', true),
    ('Maboke de capitaine', 'Poisson capitaine cuit en papillote.', 9000, 'Poissons et Maboke', '/images/demo/sapidite/maboke-capitaine.png', true),
    ('Silure braise', 'Silure grille et sauce pimentee maison.', 8500, 'Poissons et Maboke', '/images/demo/sapidite/silure-braise.png', false),
    ('Missala sautees du Niari', 'Grosses crevettes de riviere sautees.', 12000, 'Poissons et Maboke', '/images/demo/sapidite/missala-niari.png', true),
    ('Saka-saka au poisson fume', 'Feuilles de manioc pilees et poisson fume.', 7000, 'Plats traditionnels', '/images/demo/sapidite/saka-saka-poisson-fume.png', true),
    ('Pondu au boeuf fume', 'Pondu traditionnel accompagne de boeuf fume.', 7500, 'Plats traditionnels', '/images/demo/sapidite/pondu-boeuf-fume.png', false),
    ('Makayabu sauce tomate', 'Morue salee en sauce tomate.', 6500, 'Plats traditionnels', '/images/demo/sapidite/makayabu-tomate.png', false),
    ('Poulet sauce graine', 'Poulet mijote dans une sauce graine onctueuse.', 8000, 'Plats traditionnels', '/images/demo/sapidite/poulet-sauce-graine.png', false),
    ('Jus de bissap maison', 'Boisson fraiche a base d hibiscus.', 1500, 'Boissons maison', '/images/demo/sapidite/jus-bissap.png', false),
    ('Jus de gingembre maison', 'Jus frais au gingembre.', 1500, 'Boissons maison', '/images/demo/sapidite/jus-gingembre.png', false),
    ('Jus de baobab maison', 'Boisson onctueuse au fruit du baobab.', 1800, 'Boissons maison', '/images/demo/sapidite/jus-baobab.png', false)
) AS seed(name, description, price, category_name, image_url, is_signature)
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
