# Notifications d’amis sur iPhone

Le compteur et le bandeau dans Qard sont indépendants du service Apple. Le push iPhone est facultatif. Seul le destinataire d’une nouvelle demande reçoit une alerte. Elle ne contient ni nom, ni photo, ni adresse publique.

## Activation de la version TestFlight

1. Dans [Apple Developer, Identifiers](https://developer.apple.com/account/resources/identifiers/list), ouvrir Qard (`app.myqard.ios`), cocher **Push Notifications** et enregistrer. Conserver les domaines associés. [Configuration Apple](https://developer.apple.com/documentation/usernotifications/registering-your-app-with-apns).
2. Dans [Profiles](https://developer.apple.com/account/resources/profiles/list), régénérer le profil App Store de Qard avec le certificat de distribution existant. Mettre à jour le profil dans [Codemagic, équipe Qard](https://codemagic.io/teams/6b325c8e5ec2969d5a6a3879) pour que le profil sélectionné autorise les notifications de production.
3. Dans [Keys](https://developer.apple.com/account/resources/authkeys/list), utiliser une clé **Apple Push Notifications service (APNs)** de production autorisée pour Qard. La clé App Store Connect ne convient pas. [Consignes Apple sur les clés](https://developer.apple.com/help/account/manage-keys/create-a-private-key/).
4. Dans [Vercel, variables de production du projet](https://vercel.com/ikybgs-projects/ikyane-digital-card/settings/environment-variables), enregistrer `APNS_TEAM_ID`, `APNS_KEY_ID` et le contenu complet du fichier .p8 dans `APNS_PRIVATE_KEY` en mode sensible. Ne jamais copier la clé dans Git, le chat ou le code iOS. Redéployer la production pour charger ces variables.
5. Dans [Codemagic](https://codemagic.io/app/6b325ccd8462d672cc3b7dbd/settings), lancer le workflow **Qard — envoi TestFlight interne uniquement** depuis la branche `codex/qard-ios-migration`. La variable `QARD_PUSH_ENABLED=true` est déjà définie pour ce workflow. Le script applique alors les droits APNs et vérifie la signature de l’archive. Sans ce paramètre, les anciennes configurations restent compilables et l’interrupteur est masqué.
6. Installer la nouvelle version depuis TestFlight. Dans **Amis → Notifications d’amis**, activer l’option puis accepter la demande iOS. Cette préférence est liée à la session de cet iPhone.

## Vérification avec deux comptes de test

- Sur le compte destinataire, verrouiller l’iPhone. Envoyer une seule demande depuis l’autre compte. Toucher la notification doit ouvrir Amis, où la demande est visible. Un nouvel envoi en doublon ne doit rien déclencher.
- Refaire le test au premier plan sur le tableau de bord. Un seul bandeau apparaît avec le compteur. Accepter ou refuser retire la demande du compteur. Un refus de permission iOS n’empêche pas d’utiliser Amis.
- Désactiver les notifications, puis vérifier qu’une autre demande n’affiche plus d’alerte système. Retirer le partage doit empêcher une nouvelle ouverture de la carte et du QR via Amis. Un lien public déjà transmis reste utilisable tant que la carte est publiée.
