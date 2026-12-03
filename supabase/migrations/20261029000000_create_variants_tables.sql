-- Migration pour ajouter le support des variants
-- Date: 2026-10-29

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Table pour les variants (ex: Taille, Accompagnement)
CREATE TABLE IF NOT EXISTS variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
-- Table pour les options de variants (ex: Petit/Moyen/Grand, Frites/Riz)
CREATE TABLE IF NOT EXISTS variant_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_modifier DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
-- Table de liaison entre menu_items et variants
CREATE TABLE IF NOT EXISTS menu_item_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  is_required BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(menu_item_id, variant_id)
);
-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_variants_restaurant ON variants(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_variant_options_variant ON variant_options(variant_id);
CREATE INDEX IF NOT EXISTS idx_menu_item_variants_menu_item ON menu_item_variants(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_menu_item_variants_variant ON menu_item_variants(variant_id);
-- RLS (Row Level Security)
ALTER TABLE variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE variant_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_variants ENABLE ROW LEVEL SECURITY;
-- Policies pour variants
CREATE POLICY "Public can view variants"
  ON variants FOR SELECT
  USING (true);
CREATE POLICY "Restaurant members can manage variants"
  ON variants FOR ALL
  USING (
    restaurant_id IN (
      SELECT restaurant_id FROM restaurant_members
      WHERE user_id = auth.uid()
    )
  );
-- Policies pour variant_options
CREATE POLICY "Public can view variant options"
  ON variant_options FOR SELECT
  USING (true);
CREATE POLICY "Restaurant members can manage variant options"
  ON variant_options FOR ALL
  USING (
    variant_id IN (
      SELECT v.id FROM variants v
      INNER JOIN restaurant_members rm ON rm.restaurant_id = v.restaurant_id
      WHERE rm.user_id = auth.uid()
    )
  );
-- Policies pour menu_item_variants
CREATE POLICY "Public can view menu item variants"
  ON menu_item_variants FOR SELECT
  USING (true);
CREATE POLICY "Restaurant members can manage menu item variants"
  ON menu_item_variants FOR ALL
  USING (
    menu_item_id IN (
      SELECT mi.id FROM menu_items mi
      INNER JOIN restaurant_members rm ON rm.restaurant_id = mi.restaurant_id
      WHERE rm.user_id = auth.uid()
    )
  );
-- Fonction pour mettre à jour updated_at
CREATE OR REPLACE FUNCTION update_variants_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
-- Trigger pour updated_at
CREATE TRIGGER variants_updated_at
  BEFORE UPDATE ON variants
  FOR EACH ROW
  EXECUTE FUNCTION update_variants_updated_at();
-- Commentaires
COMMENT ON TABLE variants IS 'Variants pour les items du menu (tailles, options, etc.)';
COMMENT ON TABLE variant_options IS 'Options disponibles pour chaque variant';
COMMENT ON TABLE menu_item_variants IS 'Liaison entre items du menu et leurs variants';
