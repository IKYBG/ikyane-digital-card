# Continuité UX Qard — correctifs du 28 décembre 2026

Suite à l’audit UX/UI du 28 décembre (référence c0e6b58) et à la demande d’implémentation du fondateur. La palette issue de la bannière, la photographie d’accueil, les motifs et le dock existants sont conservés.

> Mise à jour : le fondateur a ensuite demandé le retour des slides. La seconde passe est documentée dans [Tarifs, QR et navigation](ux-tarifs-qr-2026-12-28.md). Les lignes ci-dessous décrivent la première livraison.

## Décisions et couverture

| Audit | Changement |
|---|---|
| 01 | Brouillon du profil conservé en mémoire par identifiant de profil lors d’un départ/retour. Échec explicite, reprise et abandon. Protection avant rechargement lorsque le navigateur la prend en charge. Aucune persistance de mot de passe. |
| 02, 07 | Nom centralisé dans Mon identité. Paramètres ne sauvegarde que l’adresse publique : suppression de la séquence adresse réussie/nom échoué. |
| 03 | Sélection des statistiques par date, repli vers une date réelle si la période raccourcit ; état vide explicite. |
| 04 | Conditions et confidentialité partagent leur contenu entre pages publiques et lecture modale. Le formulaire d’inscription reste monté. |
| 05 | Mécanisme existant de préchauffage des motifs, préparation et transition de l’aperçu conservé. Tests navigateur de fermeture/retour effectués ; mesure de fluidité sur iPhone toujours nécessaire. Aucun gain FPS affirmé. |
| 06 | Deux onglets d’identité utiles ; accès direct aux liens et coordonnées. |
| 08 | Totaux distincts : visibles, masqués, à corriger ; bouton indiquant le total enregistré. |
| 09 | Recadrer l’image actuelle ou Remplacer depuis le crayon. Annuler ne modifie pas l’image. Une image déjà recadrée ne permet pas de retrouver les pixels retirés de son original. |
| 10 | Libellé Aperçu harmonisé ; retrait de la prévisualisation intégrée mobile redondante. Aperçu intégré conservé sur ordinateur. |
| 11 | Suggestions rapides et un catalogue complet commun, accessible depuis Ajouter un lien ou Tout voir. |
| 12 | Contenu des rubriques et lignes maintenu durant le repli, inerte lorsqu’il est fermé. Le glisser-déposer conserve son débordement visible en mode organisation. |
| 13, 14 | Le choix de style est un essai : Appliquer ce style ou Annuler l’essai. Brouillon conservé en mémoire lors de la navigation ; reprise explicite après erreur ; publication protégée contre les choix concurrents. |
| 15, 16 | Confirmation de copie temporaire. URL sélectionnable et autre moyen de partage en cas d’échec. |
| 17 | Inscription en deux étapes : e-mail puis mot de passe avec confirmation. |
| 18 | Adresse destinataire affichée, renvoi avec délai calculé sur l’heure réelle et message d’erreur. Utiliser une autre adresse revient à l’étape e-mail ; cela ne prétend pas modifier un compte non confirmé sans authentification. |
| 19 | Résumé de ce qui sera visible ; Publier ma Qard ou Continuer en brouillon. |
| 20 | Vérification de l’adresse dès la saisie ; réponses périmées ignorées ; sauvegarde désactivée tant que l’adresse n’est pas validée. |
| 21 | Confirmation explicite après changement du mot de passe et effacement des champs avant de continuer. |
| 22 | Retrait du compteur de téléchargements de contact du premier niveau ; aucune réintroduction du lien supprimé. |
| 23 | Zone tactile Tout voir d’au moins 44 px. |
| 24 | Retour contextuel pour les pages secondaires ouvertes depuis le conteneur iOS ; seul le chemin interne est mémorisé dans la session. À contrôler aussi sur appareil. |
| 25 | Suppression des déplacements latéraux entre destinations du dock, dont Style. Arrivée raccourcie et décalage entre blocs réduit. Replis harmonisés et mouvement réduit respecté. |
| 26 | Proposition de valeur explicite dès l’accueil, sans remplacer la photographie choisie ni ajouter une nouvelle mise en scène. |
| 27 | Titres et profondeur des tarifs atténués ; Pro clairement annoncé comme non ouvert. |
| 28, 29 | Erreurs contextualisées sans inventer une panne réseau ; carte indisponible : aide pour vérifier l’adresse et Réessayer avant l’inscription. |
| 30 | Vouvoiement des erreurs, validations, récupération et documents ; terminologie e-mail cohérente. |

## Demandes supplémentaires de mouvement

- Actualisation : seuil tactile réduit, départ possible sur les zones non éditables plutôt que rejet de tous les liens/boutons/formulaires. Champs, volets, gestes horizontaux et poignées de réorganisation restent protégés.
- Accès visible à Actualiser dans Menu ; même état de chargement et même protection contre les doublons que le geste.
- Le blocage global `overscroll-behavior-y: none` devient `contain` : le rebond de bord est laissé au navigateur/WKWebView. Aucun faux défilement forcé ne concurrence le geste natif. Son ressenti doit être confirmé sur l’iPhone.

## Vérification

- 294 tests automatiques dans 57 fichiers ; lint et contrôle TypeScript.
- 19 assertions de parcours dans Chrome mobile isolé : échec et restauration de brouillon, sauvegarde d’adresse, rubriques, essai/échec/annulation du style, catalogue, période statistique, conditions et saisie d’inscription.
- Liste longue : hauteur intermédiaire non nulle pendant la fermeture puis zéro ; onze cibles de réorganisation accessibles. Geste tactile CDP : `ready` puis `done` ; défilement configuré en `contain`.
- 30 combinaisons de pages publiques et largeurs (320/390/1280) : aucun débordement horizontal ni exception JavaScript capturée ; réponse 404 attendue pour une carte inexistante.
- Carte publique : recto/verso, ouverture/fermeture du volet, focus rendu à Tout voir, avec et sans mouvement réduit.
- Aucun compte réel, lien réel, abonnement ou mot de passe modifié pour ces essais. Les erreurs de sauvegarde utilisent des réponses simulées.

## Limites à conserver dans le bilan

Pas de simulateur iOS ni d’iPhone contrôlé par l’agent. Le ressenti du rebond, le clavier natif, le partage vers une application externe, la réception effective des e-mails et les mesures de rendu de l’aperçu restent à vérifier sur appareil. Les brouillons en mémoire survivent aux changements de rubrique, pas à l’arrêt forcé de l’application. Les images et données personnelles de l’audit restent hors du commit de publication.
