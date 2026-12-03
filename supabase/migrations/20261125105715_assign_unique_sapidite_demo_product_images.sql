-- Replace the first-pass category images with one dedicated local image per
-- Sapidite demo product. Other tenants and non-demo menu items are untouched.
UPDATE public.menu_items AS item
SET image_url = demo_image.image_url,
    updated_at = now()
FROM public.restaurants AS restaurant,
(
  VALUES
    ('Poulet braise entier', '/images/demo/sapidite/poulet-braise-entier.png'),
    ('Demi-poulet braise', '/images/demo/sapidite/demi-poulet-braise.png'),
    ('Brochettes de boeuf', '/images/demo/sapidite/brochettes-boeuf.png'),
    ('Travers de porc braises', '/images/demo/sapidite/travers-porc-braises.png'),
    ('Capitaine braise', '/images/demo/sapidite/capitaine-braise.png'),
    ('Maboke de capitaine', '/images/demo/sapidite/maboke-capitaine.png'),
    ('Silure braise', '/images/demo/sapidite/silure-braise.png'),
    ('Missala sautees du Niari', '/images/demo/sapidite/missala-niari.png'),
    ('Saka-saka au poisson fume', '/images/demo/sapidite/saka-saka-poisson-fume.png'),
    ('Pondu au boeuf fume', '/images/demo/sapidite/pondu-boeuf-fume.png'),
    ('Makayabu sauce tomate', '/images/demo/sapidite/makayabu-tomate.png'),
    ('Poulet sauce graine', '/images/demo/sapidite/poulet-sauce-graine.png'),
    ('Jus de bissap maison', '/images/demo/sapidite/jus-bissap.png'),
    ('Jus de gingembre maison', '/images/demo/sapidite/jus-gingembre.png'),
    ('Jus de baobab maison', '/images/demo/sapidite/jus-baobab.png')
) AS demo_image(name, image_url)
WHERE restaurant.slug = 'sapidite'
  AND item.restaurant_id = restaurant.id
  AND item.name = demo_image.name
  AND item.image_url IS DISTINCT FROM demo_image.image_url;
