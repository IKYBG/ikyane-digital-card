# Aperçu Safari iPhone — 21 décembre 2026

## Observation

Source utilisateur : `ScreenRecording_12-21-2026 00-26-47_1.mp4`, 7,567 s, 1170 × 2532, 60 images/s. Le clip montre plusieurs ouvertures/fermetures de l’aperçu depuis l’éditeur, et non un retournement de carte. L’utilisateur confirme que Chrome PC fonctionne correctement.

Décodage des images : lors de la première fermeture, l’état translucide apparaît vers 1,45 s, reste presque inchangé jusqu’à 1,65 s, puis disparaît. Les fermetures suivantes présentent le même plateau (environ 3,167–3,383 s, 4,833–5,05 s, 6,683–6,9 s). Ces intervalles décrivent les pixels de l’enregistrement ; ils ne constituent pas une mesure du thread JavaScript de Safari.

## Chemin de rendu corrigé

- L’ancienne piste transform/opacity portait sur le `<dialog>` natif lui-même, simultanément avec son `::backdrop`, son clipping arrondi, son défilement et un SVG à éclairage diffus/spéculaire.
- Les propriétés de couleur enregistrées de `BannerScene` transitaient pendant 240 ms au montage. Elles pouvaient invalider le filtre SVG durant l’entrée de 280 ms. Mettre les animations CSS en pause ne désactivait pas ces **transitions**.
- Le dialogue natif est maintenant un hôte fixe et transparent. Une surface enfant conserve le même agrandissement/déplacement/fondu et un voile indépendant assombrit le fond, sans filtre de flou. Focus, modalité native, Échap et retour au déclencheur restent assurés.
- La palette est préchargée, injectée dès le montage et ne transite pas dans cet aperçu. L’attente facultative de palette est bornée à 500 ms ; une palette tardive conserve un SVG vivant afin de ne pas figer du gris.
- Le relief et son masque sont calculés une seule fois avant l’entrée, dans une texture de canvas. Les dégradés, la lumière, l’ombre de contact et les tracés restent ceux du SVG existant. L’animation déplace ensuite les pixels déjà calculés, sans réexécuter la chaîne d’éclairage.
- Texture suréchantillonnée (2× à 3×, plafond 3 millions de pixels / 12 Mo de pixels RGBA), marge de 10 % pour les pointes ; pas de cache global de bitmaps. Canvas retiré, dimensions remises à zéro et URL Blob révoquée à la fermeture. Le SVG demeure géré par React et sert de repli si préparation impossible/annulée (décodage borné à 800 ms).
- Le contrôleur du flip public n’est pas modifié. La texture de l’aperçu reste en place pendant ses deux faces.

Les différences de moteur sont une hypothèse étayée par la vidéo et le chemin de rendu, pas une identification certaine d’un ticket WebKit. Les anciens tickets WebKit [230008](https://bugs.webkit.org/show_bug.cgi?id=230008) et [252536](https://bugs.webkit.org/show_bug.cgi?id=252536), déjà corrigés, documentent des interactions dialog/backdrop mais ne prouvent pas la cause sur cet iPhone. La documentation [WebKit du dialogue](https://webkit.org/blog/12209/introducing-the-dialog-element/) confirme la modalité native conservée.

## Vérification

98 tests Vitest, lint, TypeScript et build de production valides. Tests : préparation avant lancement, annulation, réduction des animations, budget texture, absence de motif, échec de décodage/sérialisation, libération des ressources et conservation du SVG en repli.

Chromium local, 390 × 844 et bureau : hôte sans transformation ; surface avec valeurs intermédiaires à l’entrée et à la sortie ; texture disponible avant la première étape visible ; teintes de bannière conservées ; flip aller/retour ; fermeture et focus restauré ; aucun débordement horizontal du panneau (366/366 px). Texture observée : 782 × 1478 pixels en viewport mobile à DPR 1 avec suréchantillonnage 2×. Pas d’erreur console observée.

Limite : ce contrôle Chromium, même au format téléphone, ne remplace pas une nouvelle exécution sur Safari iPhone ni un profilage matériel sur un PC d’entrée de gamme. Il vérifie la suppression du travail de filtre pendant le mouvement, pas une cadence universelle garantie. Preuves locales : `/tmp/qard-ios-1221/`.
