# Qard · Contrôles de navigation et de fluidité du 28 décembre 2026

Références visuelles conservées — accueil connecté, Ma Qard et Style. La couleur vient de la bannière. Le fond clair et le relief des commandes restent communs aux rubriques.

## Parcours vérifiés dans Chrome

Application locale avec un profil fictif et services simulés. Les tests tactiles utilisent le marqueur de la coque iOS. Ils ne mesurent ni WebKit ni la cadence d’un téléphone.

| Chemin à suivre | Vérification réalisée |
| --- | --- |
| Accueil → Connexion → Mot de passe oublié | Afficher puis masquer le mot de passe, simuler un refus réseau, contrôler la possibilité de reprendre la saisie. Examiner aussi le lien de réinitialisation expiré. |
| Inscription → Continuer → Conditions d’utilisation | Ouvrir puis fermer la lecture dans l’inscription. Vérifier la lisibilité des pages Conditions et Confidentialité seules. |
| Première Qard → Identité → Adresse → Photo → Contact | Passer les étapes et revenir à la photo sans publier. |
| Accueil connecté → Ma Qard → Liens → Style → Menu | Aller puis revenir dans l’ordre inverse. Les glissements suivent le sens du trajet. Un changement proche prend 280 ms pour la capsule, la traversée complète est plafonnée à 376 ms. |
| Ma Qard → Crayon de la photo | Fermer sans modification, garder la bannière, simuler une suppression refusée puis annuler. Vérifier également l’accès à Votre univers et le retour au clavier. |
| Liens → Ajouter un lien | Ouvrir le catalogue, parcourir les trois filtres, sélectionner TikTok puis fermer. Ouvrir les options d’un lien, passer en organisation et chercher une plateforme absente. |
| Style → Tout voir → Motif | Sélectionner les 13 motifs. Mesurer la position des onglets avant et après le premier essai. Ouvrir Thème, changer le rendu, annuler. Simuler un enregistrement refusé et retrouver les choix Réessayer et Annuler. |
| Style → Aperçu | Ouvrir et fermer la carte avec motif, puis avec la réduction des animations. |
| Carte publique → Entrer en contact → Tout voir | Vérifier le verso, le volet de liens, sa fermeture et le retour au profil. |
| Menu → Statistiques → Mon QR code | Passer par 7, 90 et 30 jours avec une activité vide. Ouvrir le QR, l’agrandir et le fermer. Déclencher copie et téléchargement sans conclure à une sauvegarde dans Fichiers sur iPhone. |
| Menu → Paramètres | Ouvrir les sections de sécurité et de fermeture du compte. Modifier une adresse localement, tenter de partir puis rester dans les réglages. |
| Tarifs | Ouvrir et fermer les trois réponses de la FAQ. |
| Adresse inconnue | Examiner le message et le lien de retour à l’accueil. |

Les contrôles de largeur à 320 et 1280 pixels ont porté sur 15 pages et états par largeur. Aucun débordement horizontal du document observé. Les interactions tactiles principales ont aussi été exercées à 390 × 844.

## Ce qui reste à valider

- Sur iPhone, répéter le trajet Liens → Style → Menu pendant le chargement d’un motif, puis ouvrir et fermer l’aperçu plusieurs fois. Observer le haut de l’écran et les changements rapides de direction.
- Lever le clavier dans Ajouter un lien, descendre au dernier champ et le refermer. Vérifier les marges, le défilement, la barre du bas et la reprise après mise en arrière-plan.
- Confirmer sur appareil le partage natif, la lecture du QR, les vibrations et la fluidité avec et sans économie d’énergie.
- Les simulations ne couvrent pas les comptes réels, la livraison des e-mails, Google, la suppression réelle de données ou les destinations tierces. Les contrôles ne constituent pas une certification exhaustive de chaque combinaison.
