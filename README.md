# Qard

Application web de cartes de contact numériques : un profil personnalisable, une URL permanente et un QR code pour partager ses coordonnées.

[Découvrir Qard](https://ikyane-digital-card.vercel.app/)

## Fonctionnalités principales

- Création et personnalisation d’un profil public avec avatar, bannière et liens.
- Partage du profil via une URL dédiée `/u/[slug]`.
- Export du QR code en PNG ou SVG.
- Tableau de bord pour gérer le contenu, l’apparence et les statistiques.
- Authentification par email et mot de passe, avec réinitialisation.

## Organisation du dépôt

- `app/` : pages et routes de l’application.
- `components/` : composants de l’interface.
- `lib/` : logique et utilitaires partagés.
- `supabase/migrations/` : migrations de la base de données.

La suite détaille les technologies, l’installation et la configuration.

## Stack

- Next.js 16, App Router, React 19 et TypeScript strict
- Supabase Auth, PostgreSQL, Row Level Security et Storage
- Tailwind CSS, composants shadcn/ui, Motion et Lucide
- Zod, React Hook Form et dnd-kit
- QRCode pour les exports PNG/SVG

## Installation

```bash
npm install
copy .env.example .env.local
npm run dev
```

L'application est disponible sur `http://localhost:3000`.

## Configuration Supabase

1. Créer un projet Supabase.
2. Copier l'URL du projet et la clé **Publishable** dans `.env.local`.
3. Copier la clé **Service Role** dans `SUPABASE_SERVICE_ROLE_KEY`. Elle reste exclusivement côté serveur et sert aux analytics publics et à la suppression de compte.
4. Appliquer `supabase/migrations/20260905172919_initial_qard_schema.sql` depuis le SQL Editor ou le CLI Supabase lié au projet.
5. Dans Authentication → URL Configuration, régler Site URL sur `https://myqard.vercel.app` en production. Conserver les redirections existantes et autoriser `https://myqard.vercel.app/auth/callback?next=/reset-password` et `https://myqard.vercel.app/auth/callback?next=/onboarding`. Réserver `localhost` au développement.
6. Après avoir déployé le formulaire, dans Authentication → Emails → Reset password, utiliser le [modèle de récupération Qard](supabase/templates/recovery.html). Son lien ouvre directement Qard. L’application vérifie le jeton à la validation du formulaire. Désactiver le suivi des clics pour conserver le lien intact.
7. En production, configurer un [SMTP personnalisé](https://supabase.com/docs/guides/auth/auth-smtp) pour atteindre les personnes extérieures à l’équipe Supabase. Vérifier la réception avec une adresse de test autorisée, ouvrir le mail sur un autre appareil, changer le mot de passe puis se reconnecter. Vérifier également qu’un lien utilisé est refusé.

La migration crée les tables `profiles`, `social_links`, `appearance`, `analytics_events`, `subscriptions`, les politiques RLS, le profil automatique après signup et les buckets `avatars` et `banners`.

## Authentification et stockage

La connexion par e-mail, la réinitialisation et la protection du tableau de bord sont actives. Les écrans d’inscription et de connexion proposent Apple et Google selon les fournisseurs activés dans Supabase Auth. Les images acceptées sont JPG, PNG et WebP. Avatar de 5 Mo maximum et bannière de 8 Mo maximum.

Pour la connexion externe, enregistrer l’adresse de retour Supabase affichée dans le panneau de chaque fournisseur. Autoriser dans Supabase les deux retours exacts `https://myqard.vercel.app/auth/callback?next=/onboarding` et `app.myqard.ios://auth/callback`. Renouveler le secret Apple pour `app.myqard.web` avant son expiration dans Supabase, au plus tard tous les six mois. Conserver la clé privée hors du dépôt. Les versions iPhone sans fenêtre de connexion système conservent uniquement la connexion par e-mail.

## Stripe

Le plan et les permissions sont centralisés dans `lib/qard/plans.ts`. Le checkout reste volontairement désactivé tant que Stripe n'est pas configuré. Le frontend ne peut jamais attribuer le plan Pro.

## Vercel

1. Importer ce dépôt dans Vercel et utiliser Node.js 22.
2. Copier les variables de `.env.example` dans les variables du projet.
3. Définir `NEXT_PUBLIC_APP_URL` avec l'URL de production sans slash final.
4. Ajouter l'URL de callback Vercel dans Supabase Auth.
5. Déployer.

Un seul projet Vercel et une seule base Supabase servent toutes les Qards via `/u/[slug]`.

## Vérifications

```bash
npm run test
npm run lint
npm run build
```

Routes publiques : `/`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/pricing`, `/privacy`, `/terms`, `/u/[slug]`.

Routes privées : `/onboarding`, `/dashboard`, `/dashboard/editor`, `/dashboard/links`, `/dashboard/appearance`, `/dashboard/qr`, `/dashboard/analytics`, `/dashboard/settings`.
