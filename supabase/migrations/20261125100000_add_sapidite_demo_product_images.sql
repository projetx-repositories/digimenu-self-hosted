-- Sapidite is the product's non-production demo tenant.  Keep its imagery
-- local to the app build so previews and visual tests do not depend on a
-- third-party image host.
UPDATE public.menu_items AS item
SET image_url = demo_image.image_url,
    updated_at = now()
FROM public.restaurants AS restaurant,
(
  VALUES
    ('Poulet braise entier', '/images/demo/sapidite/poulet-braise.png'),
    ('Demi-poulet braise', '/images/demo/sapidite/poulet-braise.png'),
    ('Brochettes de boeuf', '/images/demo/sapidite/poulet-braise.png'),
    ('Travers de porc braises', '/images/demo/sapidite/poulet-braise.png'),
    ('Capitaine braise', '/images/demo/sapidite/capitaine-braise.png'),
    ('Maboke de capitaine', '/images/demo/sapidite/capitaine-braise.png'),
    ('Silure braise', '/images/demo/sapidite/capitaine-braise.png'),
    ('Missala sautees du Niari', '/images/demo/sapidite/capitaine-braise.png'),
    ('Saka-saka au poisson fume', '/images/demo/sapidite/saka-saka.png'),
    ('Pondu au boeuf fume', '/images/demo/sapidite/saka-saka.png'),
    ('Makayabu sauce tomate', '/images/demo/sapidite/saka-saka.png'),
    ('Poulet sauce graine', '/images/demo/sapidite/saka-saka.png'),
    ('Jus de bissap maison', '/images/demo/sapidite/boissons-maison.png'),
    ('Jus de gingembre maison', '/images/demo/sapidite/boissons-maison.png'),
    ('Jus de baobab maison', '/images/demo/sapidite/boissons-maison.png')
) AS demo_image(name, image_url)
WHERE restaurant.slug = 'sapidite'
  AND item.restaurant_id = restaurant.id
  AND item.name = demo_image.name
  AND item.image_url IS DISTINCT FROM demo_image.image_url;
