# Qard sur iPhone • 28 décembre 2026

## Ce que montrent les trois enregistrements

Les temps sont relatifs au début de chaque vidéo, à quelques images près. Les comparaisons portent sur les changements visibles dans la capture et sur les positions des éléments dans le navigateur. Les vidéos ne donnent ni la cadence du processeur graphique, ni la version exacte du code exécuté.

| Enregistrement | Moment | Geste et défaut visible | Correction |
| --- | --- | --- | --- |
| 23-09-25 | 0,80 s | Ma Qard montre momentanément un emplacement vide pour les photos. | Réutilisation des mêmes tailles d’image que l’aperçu avec chargement immédiat. Un premier téléchargement reste nécessaire à froid. |
| 23-09-25 | 2,45 s et 6,13 s | Depuis Liens puis Menu, Style apparaît presque en une image. Le curseur est déjà arrivé. | Le glissement de la page et du curseur part de la première position calculée. Un changement rapide annule le mouvement précédent. Le relief de chaque motif est préparé sans peindre d’abord le filtre pleine taille. |
| 23-09-25 | 4,18 s puis 6,90 s | L’écran s’assombrit avant que la carte apparaisse. Dans Style, la carte derrière reste perceptible. | Le fond part de l’état transparent, puis s’assombrit pendant l’arrivée de la carte. Vérifier la lisibilité de la superposition sur l’appareil avec le motif Astre. |
| 23-09-25 | 10,05 s et 11,63 s | Les options de Snapchat déplacent les liens suivants d’un coup dans les deux sens. | Le panneau garde ses commandes pendant la fermeture. Sa hauteur et son opacité changent ensemble. |
| 23-10-38 | 0,97 à 1,25 s puis 1,92 s | Organiser empile les icônes au-delà du quatrième lien. Terminer décale le début de la liste. | Les lignes conservent leur hauteur. Une seule zone révèle les lignes supplémentaires. L’aide et la commande de bas de liste se replient progressivement. |
| 23-10-49 | 1,33 s puis 2,00 s | La recherche sort de la zone visible puis le volet disparaît en deux images. | Le catalogue défile sous la recherche en portrait. Sur écran court ou avec clavier, tout le contenu peut défiler. Le volet rejoint le bas de l’écran pendant que le fond s’éclaircit. |

## Comparaison locale

Référence du dépôt `9a130ef`. Deux compilations de production avec le même profil fictif et neuf liens. Fenêtre de 390 × 844, identification de l’app iOS. WebKitGTK sous Linux en rendu logiciel et Chrome avec simulation tactile. Le relais local utilisé pour WebKit désactive uniquement la mise à niveau HTTPS sur la copie de test. Aucune modification de la politique de sécurité en production.

Pour chaque action, on relève une valeur à chaque rappel de rendu, arrondie au pixel, en ignorant les doublons consécutifs pour les positions et hauteurs. Une séquence de deux valeurs correspond à un saut direct. Ces chiffres décrivent un passage du scénario et peuvent varier avec la charge. Ils ne mesurent pas les images par seconde sur iPhone.

| Mesure | WebKit avant → après | Chrome avant → après |
| --- | --- | --- |
| Hauteurs observées à l’ouverture des options | 2 → 21 | 2 → 17 |
| Hauteurs observées à la fermeture des options | 2 → 21 | 2 → 17 |
| Relevés avec deux lignes superposées pendant Organiser | 16 → 0 | 15 → 0 |
| Déplacement vertical de la recherche pour 180 px de défilement | −180 → 0 px | −180 → 0 px |
| Position du haut du volet en fermeture | 349 à 373 → 265 à 876 px | 349 à 373 → 265 à 876 px |
| Positions horizontales de Liens vers Style | 6 → 10 | 9 → 13 |
| Positions horizontales de Menu vers Style | 5 → 11 | 9 → 13 |
| Opacité initiale du voile d’aperçu | 100 % → 0 % | 0 % → 0 % |

Sur Chrome, un premier essai du nouveau volet a révélé un défilement automatique interne de 504 px à l’ouverture. Après correction, le conteneur reste à 0 px et seul le panneau se déplace. Les derniers résultats restent accessibles aux formats 320 × 568, 390 × 844, 844 × 390 et 1280 × 920. Les essais incluent la fermeture pendant l’ouverture, des changements rapides d’onglet et de motif, la réduction des animations, un chargement de relief lent ou bloqué et l’absence de Worker.

## À vérifier sur l’iPhone physique

1. Fermer complètement Qard et rouvrir. Passer de Liens à Style, puis de Menu à Style. Refaire immédiatement en sens inverse. Le curseur doit suivre le dernier choix et le motif doit rester celui sélectionné.
2. Depuis Style avec Astre, ouvrir et refermer Aperçu deux fois. Comparer le premier passage au suivant. Contrôler le flou, les reflets et l’absence de saut au retour.
3. Dans Liens, ouvrir et fermer les options, puis toucher Organiser avec au moins cinq liens. Contrôler la jonction entre les quatrième et cinquième lignes.
4. Ouvrir Ajouter un lien, descendre au dernier résultat puis fermer avec la croix. Refaire avec le clavier affiché. Vérifier le retour de la barre du bas et la position de la page.

Les captures originales ne sont pas incluses dans le dépôt. La validation sur appareil physique reste ouverte.
