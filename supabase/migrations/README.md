# Migrations & Seeds Supabase (Self-Hosted & Cloud)

Ce répertoire contient la chaîne complète et déterministe des migrations PostgreSQL de DigiMenu, compatible avec **Supabase Self-Hosted (Docker)** et **Supabase Cloud**.

## Architecture des migrations

1. **Socle initial réconcilié (`20261028*` → `20261120000600`)** :
   - Crée et aligne le schéma multi-tenant canonique (`restaurants`, `restaurant_members`, `categories`, `menu_items`, `variants`, `menu_item_variants`, `tables`, `orders`, `order_items`, `delivery_settings`, `security_audit_log`, `request_rate_limits`).
   - Installe les fonctions d'autorisation `SECURITY DEFINER`, les politiques RLS multi-tenant, le trigger `provision_restaurant_admin` sur `auth.users` et la publication `supabase_realtime`.
   - **Isolation des données de démonstration** : `20261120000500_default_tenant_and_seed.sql` ne crée **aucun** restaurant de démo sur une base neuve de production, sauf si `SET app.install_demo_data = 'true'` est activé ou si des lignes historiques orphelines existent.
2. **Fonctionnalités métier avancées (`20261121*` → `20261129*`)** :
   - Catalogue de thèmes client (`classic`, `express-red`, `cafe-peach`) et bucket `theme-previews`.
   - Groupes d'options de menu (`composition` incluse vs `supplement` payant) et recommandations.
   - Sessions de table partagées, approbation hôte/employé, QR codes tournants, périmètre GPS sur place (`postgis`) et expiration automatique des sessions vides (`pg_cron`).
3. **Portabilité Self-Hosted (`20261201231500_self_hosted_media_and_phone_flexibility.sql`)** :
   - Bucket natif `restaurant-media` protégé par RLS multi-tenant (remplaçant la dépendance obligatoire à Cloudinary).
   - Validation téléphonique internationale **E.164** par défaut (`^\+[1-9][0-9]{7,14}$`) avec surcharge optionnelle `restaurants.phone_regex` par établissement.

## Seeds optionnels (`supabase/seeds/`)

- `supabase/seeds/demo_sapidite.sql` : installe de façon idempotente le restaurant de démonstration `La Sapidite` et son catalogue complet lorsque `INSTALL_DEMO_DATA=true`.

## Règles d'évolution

- Ajouter toute évolution dans une nouvelle migration horodatée (`YYYYMMDDHHMMSS_description.sql`).
- Toujours activer RLS sur toute nouvelle table du schéma `public` et utiliser `TO anon` / `TO authenticated` (jamais `auth.role()`).
- Ne jamais insérer de données de démonstration non conditionnelles dans `supabase/migrations/`.
