# Photographies en particules

L’accueil, l’inscription (et la création guidée) et la connexion partagent
`components/qard/ParticleImage.tsx`. Il s’agit d’une implémentation originale du
comportement observable du préréglage **Drift** de la
[démonstration Particle Image](https://pro.reactbits.dev/docs/components/particle-image).
Le code du composant commercial n’a pas été installé ni récupéré.

Les particules échantillonnent les couleurs de la photographie sélectionnée par
le navigateur : courants continus, transmission de l’élan du pointeur dans un
rayon de 100 px, amortissement et renouvellement individuel sur 200 pas. Aucun
effet de dispersion globale n’est déclenché à chaque entrée de souris.

Un appui ou un toucher ajoute une pression locale : montée progressive sur
environ 100 ms, écartement des grains avec un courant tangentiel, puis
relâchement amorti. Les appuis rapprochés gardent l’énergie présente et renforcent
progressivement la dispersion, avec une limite de pression. Jusqu’à quatre zones
récentes restent actives ; le nombre de particules simulées ne change pas avec
les clics. Un tap très bref reste visible ; un appui maintenu suit le
doigt. Les écouteurs sont passifs et ne capturent pas le pointeur : le défilement
reste natif. Les boutons et liens ne déclenchent pas cette pression, et une
annulation tactile, une perte de focus ou une mise en pause libère l’appui.

Le moteur WebGL 2 est chargé après la photographie et conserve ses positions sur
le GPU. La densité est plafonnée selon l’appareil, puis réduite si la cadence
baisse. L’animation s’arrête hors écran et dans un onglet masqué ; les ressources
sont libérées au démontage. La préférence de réduction des animations et
l’absence de WebGL conservent la photographie fixe.

Les échantillons de l’image sont répartis par cellules, puis permutés pour que
les réductions de densité couvrent toujours toute la scène. Les grains sont plus
opaques et la dérive au repos plus faible : les petites silhouettes des écrans
de connexion et d’inscription restent discernables sans ajouter une photo fixe
derrière le champ. Les grains disparaissent brièvement avant leur renouvellement.

Le `<picture>` existant reste présent dès le rendu serveur, puis devient invisible
après le premier rendu du champ. L’image animée est exclusivement reconstruite
par les points colorés sur un fond opaque : aucune photographie n’est dessinée
derrière les particules. Une dispersion révèle donc réellement des vides, qui
se comblent quand les particules se renouvellent.

Le canevas reprend
son `currentSrc`, son cadrage centré et son mode `cover` ou `contain`, sans second
téléchargement. Le changement de photographie inscription/connexion conserve
le fondu existant. Les textes, formulaires et commandes sont hors du canevas.

Validation : comparaison visuelle de la référence et des trois pages ; contrôles
PC 1440 × 900 et mobile 390 × 844 ; tests de cadrage et de cycle de vie (pause,
réduction des animations, source adaptative, repli et démontage).
