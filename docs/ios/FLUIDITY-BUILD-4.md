# Adaptation iPhone — build 4, 28 décembre 2026

Suite à la vidéo utilisateur de 36 secondes (17:41:28), première correction ciblée ; pas une validation complète des 127 états iOS.

- WKWebView ancré aux quatre bords de la fenêtre. Les safe areas CSS protègent les commandes, les fonds restent plein écran.
- Opt-in `Qard-iOS/0.2` : les builds précédents et Safari ne reçoivent pas les nouveaux insets. Barre d’état claire sur les pages sombres, sombre sur les pages claires et la récupération native.
- Espace réservé sous les pages du dashboard ; dock à distance de l’indicateur d’accueil, masqué uniquement lorsqu’un clavier logiciel réduit le viewport. Aucun redimensionnement forcé de la WebView.
- Inclinaison tactile supprimée ; souris conservée, position de repos plane, retournement inchangé.
- Aperçu : translation/fondu sans zoom, panneau extérieur transparent sur iOS, marges tenant compte des zones système.

## Vérifications

Tests Vitest, lint, TypeScript, build Next, structure Xcode et tests du bridge exécutés sur Linux. Chrome mobile 320×844 et 390×844, données de démonstration locales, motifs Sans motif et Astre : ouverture/fermeture de l’aperçu, aucun débordement horizontal, derniers contrôles au-dessus du dock après défilement. Les insets ont été simulés dans Chrome, ce n’est pas une preuve du rendu WebKit sur iPhone.

Le test UI Xcode contrôle désormais que la WebView occupe toute la fenêtre. Il doit encore tourner sur macOS. À confirmer sur l’iPhone : barre d’état, indicateur d’accueil, clavier ouvert/fermé, rotation, fermeture répétée de l’aperçu, reprise après mise en arrière-plan, défilement avec motif et réduction des animations. Aucune mesure FPS physique annoncée.

Le baseline Web historique reste conservé. Ce lot modifie volontairement le Web partagé (inclinaison et transition) et ajoute une adaptation réservée au nouveau host ; l’ancien contrôle d’identité pixel/source ne doit plus être présenté comme réussi.

Le workflow manuel TestFlight utilise le numéro 4. Préparation, compilation distante, envoi à Apple et installation sont des étapes distinctes.
