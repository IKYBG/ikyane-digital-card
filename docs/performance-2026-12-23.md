# Audit de performance — 23 décembre 2026

Demande : améliorer la fluidité sur mobile économique, Safari et PC économique **sans changer l'expérience utilisateur**. Référence de départ : `71777fe`.

## Constats et changements retenus

- **Chargement commun** : le composant `motion` de Motion 12.23.24 embarquait aussi les fonctionnalités de déplacement et de mise en page sur les pages qui ne les utilisent pas. `MotionProvider` fournit désormais `domAnimation` **synchroniquement** aux composants `m`. Les deux utilisateurs des animations de mise en page (`ProfileChapters`, `LinksManager`) chargent `domMax` dans leur propre branche. Pas d'attente supplémentaire avant une animation ; props, courbes, durées et gestes conservés. Le mode strict détecte un retour accidentel au composant complet dans cette branche.
- **Édition** : les données de l'aperçu étaient déjà mémorisées/différées dans `ProfileEditor`, mais `QardPreview` était recalculé lors des rendus de son parent même quand ses props étaient identiques. `memo` supprime ces rendus redondants. Les changements de données et les états internes de la carte continuent de la mettre à jour.
- **Ouverture de l'aperçu** : même sans texture en cache, la tentative de réutilisation clonait le SVG et résolvait ses styles. Le chemin froid retourne maintenant immédiatement. La préparation du relief après l'entrée, la réutilisation pendant 60 s et la limite de 3 MP sont conservées.
- **Sélecteur de motifs** : suppression de 15 éléments SVG inutilisés par miniature (masques et dégradés de protection de la photo). 180 éléments de moins pour les 12 motifs. Silhouette et matériau de chaque miniature inchangés ; les cartes complètes gardent leurs masques et leur éclairage.
- **Typographie** : mêmes quatre fichiers DM Sans convertis de TTF en WOFF2, sans sous-ensemble ni changement de dessin. Vérification automatique de tous les contours, de l'ordre des glyphes, des correspondances Unicode, des métriques et des tables de positionnement/substitution. Originaux et licence conservés.

## Mesures reproductibles

Build de production Webpack, scripts modernes présents dans le HTML (scripts `nomodule` exclus). Somme des fichiers, sans cache navigateur. Gzip calculé localement : estimation de compression, pas une mesure du transfert CDN.

| Périmètre | Avant, octets JS | Après, octets JS | Gzip avant → après |
| --- | ---: | ---: | ---: |
| Accueil | 634 449 | 598 270 | 195 371 → 187 082 |
| Connexion | 801 497 | 764 912 | 243 552 → 235 206 |
| Inscription | 801 499 | 764 914 | 243 553 → 235 208 |
| Dépendances communes de MotionProvider | 124 635 | 88 468 | 40 936 → 32 651 |

Le périmètre Motion est inclus dans les routes : **ne pas additionner ces lignes**. Environ 36 Ko de JavaScript à analyser en moins par premier chargement, dont 29 % de moins pour les dépendances communes du fournisseur d'animations. Cela ne signifie pas que l'application entière est 29 % plus rapide.

Polices : **193 068 → 77 256 octets** pour les quatre fichiers, soit −60 %. Si les TTF étaient déjà servis en gzip, la comparaison compressée est 108 687 → 76 692 octets (−29 %). Le navigateur ne charge que les graisses nécessaires.

Commandes :

```sh
npm run build
node scripts/performance/measure-build.mjs
# Dans un environnement Python avec fonttools[woff] 4.69.1 :
python scripts/design/compress-fonts.py
```

## Autres chemins examinés

- Navigation : préchargement des liens, cache de route par onglet de 120 s et chargement signalé par contexte déjà présents. Pas de nouveau cache partagé de données personnelles ; aucun délai de skeleton ajouté.
- Données : lecture de profil et relations déjà jointe, dédoublonnée par requête React. Authentification et règles d'accès inchangées. Aucun indice mesuré permettant d'attribuer les saccades à une requête précise ; pas de modification spéculative du backend.
- Images : sources responsives et échantillon de palette de 32 px déjà employés ; résolution conservée pour éviter une nouvelle perte de netteté.
- Animations ambiantes : mise en pause hors écran/onglet caché déjà présente. Aucun effet visible supprimé pour fabriquer un gain.
- Retournement : le contrôleur `card-turn.ts`, sa projection 2D et le relief commun aux deux faces n'ont pas changé. Pas de retour aux plans 3D ou à deux animations indépendantes, qui avaient régressé sur iOS.
- Bibliothèques : les composants inutilisés de graphiques/anciens héros ne justifient pas de supprimer des dépendances ou de modifier l'interface actuelle.

## Vérification et limites

- 107 tests, lint, TypeScript et build de production.
- Test de non-régression : aucune lecture du DOM ni calcul de style à la première recherche de texture sans cache ; réutilisation, invalidation de palette/géométrie et annulation couvertes par les tests existants.
- Contrôles Chromium : carte publique, deux faces du retournement, ouverture/fermeture/réouverture de l'aperçu, texture préparée, sélection des rubriques et plateformes. Rubriques/plateformes vérifiées sur un banc local temporaire supprimé avant publication, sans enregistrer de modification du compte.
- Un retournement local avant : 511 ms, intervalle maximal entre callbacks 24 ms. Après : 518 ms, intervalle maximal 24 ms, tranche et fin présentes, sans secours. **Ces échantillons montrent la continuité fonctionnelle, pas une amélioration statistique des FPS**, et ne mesurent pas la durée réelle du rendu GPU.
- Le redimensionnement fourni par l'outil de navigateur est resté à 1280 × 720 malgré la demande 390 × 844 pendant cette séance. Pas de nouvelle validation mobile simulée revendiquée.
- Aucun Safari/iPhone physique ni PC/mobile économique disponible dans les outils : pas de certification de fluidité sur ces matériels. Une capture de trace sur les appareils concernés reste nécessaire pour chiffrer le gain et isoler d'éventuels blocages GPU/réseau restants. Navigation authentifiée complète non chronométrée.

Références : guides Next.js installés (`production-checklist.md`, `lazy-loading.md`) et [documentation Motion sur les fonctionnalités chargées](https://motion.dev/docs/react-reduce-bundle-size), confrontée au code de la version 12.23.24 installée.
