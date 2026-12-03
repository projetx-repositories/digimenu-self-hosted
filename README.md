# DigiMenu self-hosted

Cette édition installe un restaurant DigiMenu avec Supabase sur votre propre serveur. Elle contient la carte client, les commandes et leur suivi, les tables, les médias et l'administration du restaurant. Elle ne contient pas la vitrine ni l'inscription publique de la plateforme SaaS.

## Serveur Linux avec Docker Compose

Prérequis : Docker Engine et Compose v2. Installez l'édition publique en deux commandes :

```bash
git clone --branch self-hosted --single-branch https://github.com/projetx-repositories/digimenu-self-hosted.git
cd digimenu-self-hosted && bash deploy/self-hosted/install-self-hosted.sh
```

Le script crée `deploy/self-hosted/digimenu.env` et les secrets locaux au premier lancement. Configurez le domaine et le courriel SMTP dans `digimenu.env`, puis relancez le script. L'assistant `/setup` demande le code `INITIAL_SETUP_TOKEN` enregistré dans `deploy/self-hosted/.env.secrets`. Gardez ce fichier privé et sauvegardez-le hors du serveur.

Les images et les migrations sont associées à la version indiquée dans `deploy/self-hosted/versions.env`. Installez une release Git, pas la branche de développement, pour figer cette version.

## Dokploy

1. Créez une application **Docker Compose** liée au dépôt public, branche `self-hosted`, chemin `./deploy/self-hosted/docker-compose.dokploy.yml`.
2. Générez les secrets avec `node deploy/self-hosted/scripts/generate-secrets.mjs secrets.env` sur votre machine, puis copiez les variables de `secrets.env` et `deploy/self-hosted/digimenu.env.example` dans l'onglet **Environment** de Dokploy. Définissez `DIGIMENU_WEB_IMAGE` et `DIGIMENU_BOOTSTRAP_IMAGE` avec les tags publiés dans `versions.env` de cette release.
3. Renseignez `PUBLIC_APP_URL=https://votre-domaine` et `INITIAL_SETUP_TOKEN`. Dans **Domains**, reliez votre domaine au service `digimenu-web`, port `8080`. Dokploy gère HTTPS ; ce Compose n'expose aucun port hôte et ne lance pas Caddy.
4. Déployez et ouvrez `/setup`. Le code d'installation est la valeur `INITIAL_SETUP_TOKEN` que vous avez définie dans Dokploy.

Le service web route `/auth/v1`, `/rest/v1`, `/realtime/v1`, `/storage/v1` et `/functions/v1` vers Kong sur la même origine. Conservez les volumes Postgres et Storage entre deux déploiements. Supabase Studio reste interne au réseau Docker.

Si Docker répond « unauthorized » au téléchargement des deux images DigiMenu, leur visibilité GHCR doit être réglée sur **Public** par le propriétaire des packages avant toute installation anonyme.

## Sécurité et exploitation

La première promotion en super-administrateur exige le code d'installation généré côté serveur. Ne publiez ni `.env`, ni `.env.secrets`, ni le code d'installation. En production, utilisez HTTPS, configurez SMTP et effectuez une restauration de test avant de compter sur les sauvegardes.

Le contenu de ce dépôt correspond uniquement à la distribution self-hosted ; le dépôt source SaaS est séparé et privé.
