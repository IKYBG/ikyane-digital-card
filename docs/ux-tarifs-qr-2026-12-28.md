# Qard — seconde passe UX : navigation, Tarifs et QR

Le 28 décembre 2026, le fondateur demande explicitement de rétablir les slides gauche-droite et signale que Tarifs et QR restent incohérents malgré la première passe. Cette demande remplace la suppression des slides décrite dans le précédent bilan.

## Changements

- Navigation du dashboard : glissement latéral de 24 px, direction correspondant à l'ordre des rubriques, durée partagée de 280 ms. Une navigation attend le contenu résolu ; les signaux Suspense répétés ne relancent pas l'animation. Réduction des mouvements respectée.
- Tarifs : nouvelle composition dans la famille visuelle Qard, fond adaptatif pour le membre connecté, surfaces claires et ombres diffuses, vagues existantes, offre gratuite immédiatement identifiable. Retour contextuel et CTA adaptés à la connexion. Pro annoncé comme futur ; aucun faux achat ni abonnement déclenché. Questions avec repli progressif et état accessible.
- QR : une surface compacte, QR noir sur blanc avec marge de lecture, agrandissement modal centré, actions immédiatement sous le QR, lien sélectionnable. Fichier préparé avant le geste de partage, protection contre les taps multiples et les générations périmées, annulation silencieuse, erreurs contextualisées et téléchargement alternatif. Une carte masquée indique comment gérer sa visibilité et désactive l'export.
- Paramètres et Statistiques : retour Menu explicite, titre partagé, fond clair inférieur animé et relief cohérent. Périodes tactiles de 44 px ; état vide des statistiques avec accès direct au QR.
- Chargements : Style représente désormais la carte puis les deux onglets réels ; Statistiques quatre compteurs ; QR sa nouvelle composition. Aperçu harmonisé dans la navigation bureau.

## Contrôles

- 301 tests dans 58 fichiers, lint et TypeScript réussis.
- Sept nouveaux tests comportementaux QR : fichier prêt avant partage, doublons, annulation, partage indisponible, déclenchement du téléchargement, carte masquée, QR périmé, refus du presse-papiers (certains scénarios regroupés dans un test).
- Contrôles visuels sur données fictives : Tarifs mobile/petit écran, paramètres, QR, ouverture/fermeture de l'agrandissement et restauration du focus. QR masqué : commandes désactivées et lien de récupération visible. FAQ ouverte et fermée ; aucun débordement horizontal constaté pour Tarifs aux largeurs 320 et 1280.
- Aucun compte réel, paramètre personnel, abonnement ou lien enregistré modifié pendant ces contrôles. Banc de test retiré avant compilation et publication.

## Limites

Le navigateur intégré ne fournit pas de preuve de réception du fichier téléchargé : sa surveillance du téléchargement a expiré. Le déclenchement est couvert par test unitaire ; réception du PNG, lecture par caméra et partage natif restent à confirmer sur iPhone. Aucun gain de FPS ni validation physique iOS affirmé. Cette passe approfondit les écrans identifiés et leur navigation ; elle ne prétend pas éliminer toute friction de l'application.
