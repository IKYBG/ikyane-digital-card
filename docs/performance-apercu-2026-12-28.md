# Qard · Mesures du 28 décembre 2026

## Première ouverture de l’aperçu

Comparaison locale de la version 83c4614 et du nouveau moteur de rendu. Trois premières ouvertures par version, tableau de bord déjà chargé, profil fictif « Camille Morel », motif Flamme, neuf liens. Le serveur de test utilise le build de production avec des données en mémoire. Chaque ouverture part d’un nouveau contexte de navigation de 390 × 844 avec la signature Qard-iOS/0.2. Aucun compte réel.

| Médiane des trois mesures en ms | Chrome avant | Chrome après | WebKitGTK avant | WebKitGTK après |
| --- | ---: | ---: | ---: | ---: |
| Clic → début d’apparition de la carte | 379 | 95 | 318 | 152 |
| Clic → opacité de 95 % | 623 | 342 | 549 | 395 |
| Plus long intervalle entre deux rappels d’animation pendant l’ouverture | 335 | 27 | 142 | 36 |

Les premiers délais individuels sont de 397, 379 et 375 ms puis de 109, 95 et 87 ms dans Chrome. Dans WebKitGTK, ils sont de 322, 318 et 310 ms puis de 161, 152 et 130 ms.

Mesure par clic programmatique sur le bouton visible, horodatage avec performance.now(), puis échantillonnage à chaque requestAnimationFrame de l’attribut data-revealed et de l’opacité calculée de .q-preview-compositor-content. Le premier intervalle part du clic. Chrome mobile simulé à densité 3, 1,7 s de préparation. WebKitGTK 2.52 sous Linux hors écran, rendu logiciel, 2,6 s de préparation. Le relais HTTP local retire uniquement la directive de mise à niveau HTTPS pour ce test WebKit. La production garde sa politique de sécurité.

Ces mesures isolent la préparation et l’animation après chargement du tableau de bord. Elles ne mesurent ni le lancement à froid sur réseau mobile ni la cadence d’un iPhone physique. La comparaison porte sur le moteur avant les derniers ajustements de temporisation en cas d’erreur réseau et de libération des photos préchargées.

## Contrôles de régression

- Accueil → Aperçu, fermer aussitôt et rouvrir. Une seule carte interactive, voile progressif, retour du focus.
- Style → changer rapidement de motif, puis choisir Sans motif. Vérifier que le dernier choix reste affiché, sans retour tardif d’un ancien dessin.
- Style → changer de thème, annuler puis rouvrir la carte. Vérifier les teintes et le fonctionnement du recto-verso.
- Liens → faire défiler, remonter puis tirer vers le bas. Vérifier que l’actualisation ne part pas sur une simple pression ou un mouvement horizontal.
- Bloquer le chargement du relief puis désactiver les workers séparément. La carte doit conserver son motif et rester utilisable. Le rendu vectoriel de secours peut prendre plus de temps.
- Sur iPhone, répéter sur le réseau mobile et en mode économie d’énergie. Ce contrôle reste à faire.

## Entretien des motifs

Le script scripts/design/bake-relief.mjs prépare les 12 fichiers WebP à partir des tracés et de la géométrie SVG de Qard. Il nécessite Playwright avec Chromium à la génération uniquement. Lancer `node scripts/design/bake-relief.mjs` depuis la racine. En cas de changement graphique, incrémenter le répertoire versionné dans le générateur, le chargeur, la configuration HTTP et le test avant de régénérer les fichiers. Les cartes déjà chargées doivent pouvoir finir leur session avec les anciens fichiers.

Chaque fichier ne contient que les poids d’éclairage et le masque. Seul le motif choisi est demandé pour le relief. Les couleurs de bannière et les photos restent du côté de l’application. Le worker libère la carte précédente au changement de motif et s’arrête après 15 s d’inactivité. La surface détachée de réouverture expire après une minute.
