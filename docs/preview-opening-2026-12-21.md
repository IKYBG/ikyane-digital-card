# Ouverture de l’aperçu et transitions — 21 décembre 2026

## Demande et cause observée

Rétablir les mouvements de navigation et alléger l’ouverture de l’aperçu, en
préservant les animations demandées et la correction du dialogue Safari.

Le clic attendait la palette (jusqu’à 500 ms), le motif, puis la conversion du
SVG éclairé en texture avant de démarrer le mouvement. Chaque démontage détruisait
la texture : même une réouverture identique refaisait le calcul. Ces attentes sont
confirmées dans le code ; leurs durées exactes sur l’iPhone ne sont pas mesurées.

## Modification

- Transitions de pages : fondu + déplacement de 8 px, 220 ms (260 ms à l’arrivée),
  via Web Animations, sans boucle JS, clonage de page, attente de sortie ni flou.
  Le contenu reste interactif ; le réglage de réduction des animations est respecté.
- Le module d’aperçu reste préchargé. La palette et le motif ne bloquent plus
  l’ouverture. Une palette déjà calculée est utilisée immédiatement. Un motif
  arrivé tard déclenche ensuite sa préparation, sans retarder le panneau.
- Le dialogue natif reste fixe ; seul son panneau conserve le mouvement de 280 ms.
  À froid, le matériau vectoriel et ses ombres apparaissent sans le filtre coûteux.
  L’éclairage complet est préparé pendant un temps libre **après** l’entrée.
- Une seule texture détachée est conservée 60 secondes, au maximum 3 millions de
  pixels (12 Mo RGBA). Réutilisation si géométrie, couleurs et dimensions sont
  identiques. Les identifiants React et l’état animé ne faussent plus la clé.
- Une palette tardive est attendue hors du chemin d’ouverture ; aucune texture
  neutre n’est figée. L’annulation et les erreurs conservent le vecteur utilisable.
- Aucun nouveau calcul de relief ne démarre pendant la fermeture. Le bitmap déjà
  affiché reste présent jusqu’à la fin de la sortie. Le flip public est inchangé.

## Contrôles

103 tests : démarrage sans décodage, réutilisation, invalidation de palette,
expiration du cache, annulation, fermeture, lifecycle skeleton et reduced motion.
Lint, TypeScript et build de production valides.

Chromium local, captures DOM espacées (pas une mesure du FPS matériel) :
- ouverture froide : états intermédiaires visibles sans texture, puis texture
  ajoutée après que l’opacité du panneau a atteint 1 ;
- réouverture : texture déjà présente dans le premier échantillon de dialogue
  (40 ms après le lancement de l’action automatisée), avant le mouvement visible ;
- relief, contenu et bouton de contact présents, retour du focus après fermeture ;
- aller/retour de la carte vérifié ; en 390 × 844, panneau de 366 px,
  scrollWidth 366 px, texture 782 × 1478, aucun débordement horizontal.

Limite : aucun iPhone Safari physique ni PC d’entrée de gamme instrumenté n’est
accessible ici. Ces vérifications ne constituent pas une mesure de FPS sur ces
appareils. Le chargement initial d’un module absent du cache dépend encore du réseau.
