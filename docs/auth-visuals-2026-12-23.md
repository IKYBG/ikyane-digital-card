# Photographies et cohérence de l’authentification — 23 décembre 2026

Demande : intégrer les six photographies fournies, ne changer que l’image de
l’accueil, harmoniser les pages de connexion et de création de compte.

## Sources et dérivés

Les PNG utilisateur restent les sources ; les WebP sont des dérivés compressés
sans génération ni retouche du contenu. Association paysage / portrait :

| Page | PNG paysage (identifiant) | PNG portrait (identifiant) |
| --- | --- | --- |
| Accueil | 833e5848-68bb-4171-8bfe-71c4df5f48fc | bc6e14ec-a80c-496f-8624-b89dfc1ad448 |
| Connexion | 088d3677-5d48-46f0-995c-1763e05974d6 | 5076b062-dd79-45bc-9c26-0d38396ce4de |
| Inscription | 6235eb12-2044-437b-9544-f154f5a11eed | fc174e5c-62ac-4e57-b915-39194e820eea |

Dérivés `public/design/qard-shadows-*.webp` : largeur 2400 px paysage,
1200 px portrait ; qualité WebP 85 ; environ 126 à 215 Ko chacun.
`getImageProps` fournit les tailles adaptées au navigateur et `<picture>`
sélectionne une seule source selon le viewport.

## Périmètre

- Accueil : sources, dimensions et texte alternatif seulement ; composition,
  typographie, boutons et animations conservés.
- Authentification : une même feuille CSS module pour champs, titres, boutons,
  surfaces et espacements ; photographies distinctes par page.
- Aucun changement des opérations de connexion, inscription ou récupération.
- Suppression du décor LivingWave et de la double couche animée de photo dans
  AuthShell ; la transition légère de contenu existante reste active.

## Vérification

106 tests existants passent, lint et TypeScript valides, build de production
réussi. Contrôle visuel Chromium : accueil / connexion / inscription en desktop
et mobile, source paysage/portrait correcte, pas de débordement horizontal.
Pas de création de compte ni de soumission de mot de passe pendant les contrôles.
Aucun contrôle sur Safari physique ni benchmark sur appareil peu puissant.
