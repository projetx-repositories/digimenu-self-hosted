# DigiMenu self-hosted

Cette édition installe la carte client, les commandes, leur suivi et l'administration d'un restaurant sur votre serveur, avec ses propres services Supabase et ses propres données. La vitrine commerciale et l'inscription publique des restaurateurs de la plateforme SaaS ne sont pas incluses.

## Choisir une version

Une release associe la source, les migrations et deux images Docker au même numéro. Le tag `vX.Y.Z` convient à Docker Compose ; la branche `release/vX.Y.Z` contient le même instantané pour Dokploy. La branche `self-hosted` avance à chaque nouvelle publication et ne fige donc pas une installation.

Les commandes ci-dessous prennent `v1.0.7` comme exemple. Avant de les utiliser, vérifiez que ce tag et ses images sont publiés dans le [dépôt des releases](https://github.com/projetx-repositories/digimenu-self-hosted/tags), puis remplacez le numéro si vous choisissez une autre version.

## Installation sur un serveur Linux

Prérequis : Docker Engine, Docker Compose v2 et Git. Installez une release en deux commandes :

```bash
git clone --branch v1.0.7 --single-branch https://github.com/projetx-repositories/digimenu-self-hosted.git
cd digimenu-self-hosted && bash deploy/self-hosted/install-self-hosted.sh
```

Le script crée `deploy/self-hosted/.env.secrets` et `deploy/self-hosted/digimenu.env` au premier lancement, démarre PostgreSQL et les services Supabase, applique les migrations, puis démarre DigiMenu. Il ne remplace pas les secrets existants lors d'un second lancement. Les données PostgreSQL et les médias locaux restent dans des volumes Docker.

Avant d'ouvrir le service sur Internet, renseignez `PUBLIC_APP_URL`, `STOREFRONT_DOMAIN` et les paramètres SMTP dans `deploy/self-hosted/digimenu.env`, puis relancez le script. Par défaut, l'accès local est `http://localhost:8080`. Ouvrez ensuite `/setup` sur l'adresse configurée : l'assistant demande le code `INITIAL_SETUP_TOKEN` créé dans `deploy/self-hosted/.env.secrets` pour autoriser le premier administrateur. Gardez ce code et les fichiers de configuration privés.

## Installation avec Dokploy

1. Créez une application **Docker Compose** liée au [dépôt public](https://github.com/projetx-repositories/digimenu-self-hosted). Sélectionnez la branche figée `release/v1.0.7`, puis `./deploy/self-hosted/docker-compose.dokploy.yml` comme chemin Compose. Utilisez la même version pour la branche et les images.
2. Générez les secrets sur une machine de confiance avec `node deploy/self-hosted/scripts/generate-secrets.mjs secrets.env`. Copiez les variables produites et celles de `deploy/self-hosted/digimenu.env.example` dans **Environment**. Définissez `DIGIMENU_WEB_IMAGE` et `DIGIMENU_BOOTSTRAP_IMAGE` avec les valeurs de `deploy/self-hosted/versions.env` de cette release.
3. Définissez `PUBLIC_APP_URL=https://votre-domaine` et conservez `INITIAL_SETUP_TOKEN` parmi les variables privées. Dans **Domains**, reliez le domaine au service `digimenu-web`, port `8080`. Dokploy gère HTTPS ; ce Compose ne lance pas Caddy.
4. Déployez, puis ouvrez `/setup` et saisissez votre code d'installation pour créer le premier administrateur.

Le service web route l'API Supabase sur la même origine. Conservez les volumes PostgreSQL et Storage entre les déploiements. Supabase Studio reste interne au réseau Docker. Si le téléchargement des images renvoie `unauthorized`, vérifiez qu'elles sont publiquement accessibles dans GHCR.

## Mise à jour

Préparez une sauvegarde des données PostgreSQL, des médias locaux et des fichiers `digimenu.env` et `.env.secrets` **avant** toute nouvelle version. Si vous utilisez S3, sauvegardez aussi ses objets séparément. Conservez une copie chiffrée hors du serveur et faites un essai de restauration sur une autre instance. Ne lancez pas `docker compose down -v` sur une instance contenant des données.

Sur Docker Compose, choisissez un **nouveau** tag publié, puis, depuis le dossier `digimenu-self-hosted` :

```bash
VERSION=v1.0.7  # Remplacer par le nouveau tag publié
git fetch origin tag "$VERSION"
git switch --detach "$VERSION"
bash deploy/self-hosted/install-self-hosted.sh
```

Le script réutilise les secrets et les volumes présents et applique les migrations de la release. Vérifiez ensuite l'interface administrateur et une commande de test. Sur Dokploy, changez ensemble la branche `release/vX.Y.Z` et les deux tags d'images `:X.Y.Z`, puis déployez en conservant les variables et les volumes. La branche `self-hosted` n'est pas recommandée pour une production dont les mises à jour doivent être contrôlées.

**Limite actuelle :** l'édition publique ne fournit pas encore de commande de sauvegarde/restauration complète ni de retour arrière automatique. Revenir à une ancienne image après une migration de base ne garantit pas la compatibilité. Une restauration sur un nouvel hôte ou un déploiement Dokploy réel n'ont pas encore été validés de bout en bout.

## Vérification et dépannage

Depuis le dossier `digimenu-self-hosted`, les commandes suivantes affichent l'état et les journaux sans supprimer les données :

```bash
cd deploy/self-hosted
docker compose --env-file .env -f docker-compose.yml config --quiet
docker compose --env-file .env -f docker-compose.yml ps
docker compose --env-file .env -f docker-compose.yml logs --tail=100 db auth kong digimenu-web reverse-proxy
curl -fsS http://localhost:8080/healthz
```

Si l'installation s'est arrêtée avant la création de `.env`, relancez d'abord `bash deploy/self-hosted/install-self-hosted.sh` depuis la racine du dépôt. Si le site s'ouvre mais que `/setup` refuse le code, utilisez la valeur `INITIAL_SETUP_TOKEN` de **cette** instance. Si une image ne se télécharge pas, vérifiez que la release et ses deux images GHCR existent et sont publiques. Pour Dokploy, consultez aussi les journaux du service concerné dans le panneau.

En production, utilisez HTTPS et configurez SMTP. Ne publiez jamais `.env`, `.env.secrets`, `digimenu.env` ni le code d'installation.
