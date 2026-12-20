# Fluidité — audit du 20 décembre 2026

## Preuves et périmètre

Vidéo utilisateur `ScreenRecording_12-20-2026 23-36-32_1.mp4` : 3,153 s, 1170 × 2532, environ 60 images/s ; audio non analysé. La séquence montre l’ouverture et la fermeture de l’aperçu depuis l’éditeur, pas le retournement de la carte. Inspection dense des images entre 0,9–1,5 s et 2,1–2,65 s. À 1,152 s, la surface du dialogue est déjà présente mais la carte n’est pas encore lisible ; à 1,235 s, elle est affichée. À 2,337–2,420 s, aperçu et éditeur se superposent pendant la fermeture. La vidéo seule ne mesure pas le CPU ni la latence réseau.

Audit du chargement : layout et pages dashboard, requêtes profil, proxy de session, préchargement du menu, transitions, sauvegardes, aperçus différés, palette, ornements, effets d’ambiance, accueil et authentification.

## Causes constatées dans le code et corrections

- L’aperçu utilisait un `layoutId` commun entre le bouton et toute la carte, sous une seconde animation à ressort (échelle/translation/opacité). Le dialogue avait aussi son propre fondu. Suppression du morphing et du ressort imbriqué : un seul fondu de 140 ms, dimensions fixes, focus natif/Escape conservés. Le contour de focus du conteneur vu dans la vidéo est supprimé ; les contrôles gardent leur focus visible.
- Le composant d’aperçu et le tracé du motif n’étaient demandés qu’au montage. Ils sont préchargés après 600 ms et à l’intention (survol, focus, toucher), sans monter de SVG caché.
- Les liens du menu utilisaient le préchargement automatique partiel (`prefetch={null}`) sur des routes dynamiques avec `loading.tsx`. La documentation Next installée indique que ce mode s’arrête à la frontière de chargement. Préchargement complet des destinations du menu avec `prefetch={true}`, planifié par Next. La durée du cache mémoire privé de l’onglet reste de 120 s. Aucun cache serveur partagé de données personnelles.
- `WorkspaceStage` observait toutes les mutations `style` de son sous-arbre, même si sa condition évitait ensuite certaines mesures. Il copiait aussi le skeleton et animait tout le contenu en translation. Les frontières de chargement signalent maintenant leur montage/démontage par contexte : aucun MutationObserver, aucune copie de skeleton, un fondu de 140 ms au retour du contenu.
- Les animations CSS de l’arrière-plan sont mises en pause pendant qu’une fenêtre modale occupe l’écran. Le dialogue, rendu en portail, reste animé.

## Éléments audités et conservés

Le flip validé par l’utilisateur (cadre partagé) et sa courbe v5 sont inchangés. Les requêtes profil et relations sont déjà jointes et dédupliquées par requête React. Auth/RLS restent inchangés. Les rafraîchissements après sauvegarde sont conservés pour ne pas afficher de données obsolètes dans les autres pages. Les vignettes de motifs utilisent déjà un rendu sans filtre d’éclairage ; les palettes sont échantillonnées sur des images de 32 px et partagées en mémoire. Les aperçus latéraux lourds sont déjà exclus sur mobile. Les vagues JS sont déjà arrêtées sur pointeur tactile ; les scènes et ornements hors écran mettent leur animation en pause.

## Vérification et limites

88 tests, lint, TypeScript et build de production valides. Tests de cycle du skeleton adaptés : révélation après démontage, refresh à URL identique, annulation et réduction des animations. Contrôle navigateur local : ouverture/fermeture sans transformation des conteneurs, Escape, restitution du focus et absence de dialogue résiduel ; fin du skeleton avec aria-busy=false et opacité 1.

Le laboratoire local `/motion-preview` emploie les vrais composants, mais ne constitue pas un test authentifié de navigation. La connexion au dashboard a été demandée : les onglets disponibles étaient déconnectés. Aucune mesure avant/après de la latence authentifiée ni validation physique Safari de ce lot n’est revendiquée.

Contrôle supplémentaire en petite fenêtre : l’ombre ambiante de la carte (environ 798 px pour un contenu de 421 px) étendait la zone de défilement du dialogue à 610 px. La surface d’aperçu borne désormais cette ombre avec `overflow: clip` ; les ornements restent dans son espace intérieur. Cela corrige le défilement horizontal parasite sans modifier l’ombre de la page publique.
