# Continuer depuis Linux, sans Mac personnel

État au 28 décembre 2026 : **premier build Codemagic demandé, en attente d’un Mac M2 gratuit lors du dernier contrôle**. Aucun résultat de compilation Apple disponible à ce stade.

## Parcours Codemagic activé

Le propriétaire a connecté son compte personnel et ajouté le dépôt Qard. La page Billing a confirmé 0/250 minutes M2 utilisées et la facturation payante désactivée. Le fichier racine `codemagic.yaml` utilise le quota M2, une limite de 25 minutes, aucun déclencheur automatique, aucun secret et aucune publication. Il lance le même script de vérification du simulateur avec le test UI public activé.

La branche `codex/qard-ios-migration` a été poussée au commit `670a28c`. `vercel.json` désactive les déploiements Git uniquement pour cette branche afin de préserver la production. Source : [configuration Git Vercel](https://vercel.com/docs/project-configuration/git-configuration).

Build demandé : [Codemagic 6b325e102ec2fb6a1d46912d](https://codemagic.io/app/6b325ccd8462d672cc3b7dbd/build/6b325e102ec2fb6a1d46912d). Le service affiche « Waiting for an available Mac mini M2 » et précise que la file d’attente ne consomme aucune minute. Ne pas confondre demande acceptée et compilation réussie ; consulter ce build avant d’en relancer un.

Apple Developer et App Store Connect sont connectés. L’abonnement individuel actif et le véritable Team ID ont été observés dans la page Membership ; l’ancienne valeur fournie a été corrigée dans `Local.xcconfig`, ignoré par Git. Aucune app n’existe encore dans App Store Connect, et aucune clé, signature ou distribution n’a été créée.

## Choix pour le prototype existant

Le projet est UIKit/Swift avec WKWebView, pas React Native. Utiliser un runner macOS GitHub permet de compiler ce projet directement ; passer à Expo uniquement pour son service de build imposerait de restructurer le prototype. EAS est une option pour un projet Expo/React Native, pas un simulateur iPhone installé sur Linux. [Expo Build](https://docs.expo.dev/build/introduction/).

## Première étape : compilation et tests sur un Mac hébergé

Le fichier `.github/workflows/ios-verify.yml` est prêt pour une revue :

- Déclenchement manuel `workflow_dispatch`, jamais au push.
- Runner `macos-26`, SDK et version Xcode consignés au moment de l’exécution.
- Temps maximal 25 minutes, concurrence limitée à un job par branche.
- Permissions GitHub en lecture seule ; actions tierces épinglées à leur commit.
- Contrôle structurel puis véritable `xcodebuild build test` non signé pour simulateur.
- XCTest natif ; parcours public UI optionnel, sans compte utilisateur.
- Résultats `.xcresult`, logs et métadonnées conservés 7 jours. Aucun IPA ni upload App Store/TestFlight.

**À vérifier avant lancement :** disponibilité du runner pour le dépôt, quota/facturation du propriétaire, dépenses supplémentaires bloquées conformément à sa demande. Un plafond de temps n’est pas un plafond financier. Aucun quota gratuit n’a été vérifié ici. [Facturation GitHub](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

Le workflow doit être présent sur la branche par défaut avant son premier déclenchement manuel. Il est présent sur la branche distante `codex/qard-ios-migration`, mais pas activé sur la branche par défaut. L’activation exige donc une revue et un transfert GitHub explicite ; ne pas fusionner automatiquement, notamment si un push déclenche Vercel. [Déclenchement manuel](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

Après autorisation et activation : choisir Actions → « Qard iOS — vérification manuelle », sélectionner la révision revue, renseigner l’hôte Qard vérifié, puis lancer. Une erreur de compilation doit être corrigée avant toute demande de signature. Un job vert ne signifie ni fidélité pixel perfect ni validation des comptes.

## Deuxième étape : installation sur l’iPhone

Le propriétaire déclare posséder un compte Apple Developer. Le véritable Team ID a été vérifié sur la page Apple Developer et placé dans la configuration locale ignorée par Git. Il manque le bundle enregistré, les éléments de signature et le mode de distribution choisi. Les éléments sensibles seront configurés directement dans le gestionnaire de secrets, jamais collés dans le chat.

Deux parcours possibles, **non activés** :

1. TestFlight : build signé puis envoi à App Store Connect, uniquement après accord explicite. Ce n’est pas une publication publique, mais reste un envoi extérieur soumis à la consigne de non-publication actuelle.
2. Distribution ad hoc : iPhone enregistré dans le profil, certificat de distribution et export IPA signé ; prévoir aussi une méthode réelle d’installation (un simple fichier dans les artefacts GitHub ne suffit pas). Une distribution OTA exige un hébergement HTTPS du paquet et du manifeste, à autoriser séparément.

Sources : [signature sur runner macOS](https://docs.github.com/en/actions/how-tos/deploy/deploy-to-third-party-platforms/sign-xcode-applications), [appareils enregistrés](https://developer.apple.com/documentation/xcode/distributing-apps-to-your-development-devices), [export et manifeste OTA](https://help.apple.com/xcode/mac/current/en.lproj/dev23ea8b877.html).

Achat d’un Mac personnel et passage à Windows ne sont nécessaires à aucun de ces deux parcours. Les tests fonctionnels et visuels sur l’iPhone restent indispensables après installation.
