# Continuer depuis Linux, sans Mac personnel

État au 28 décembre 2026 : **premier build Codemagic réussi, six tests Apple passés**. Intégration Apple et certificat de distribution enregistrés dans Codemagic ; signature de Qard non encore exécutée.

## Parcours Codemagic activé

Le propriétaire a connecté son compte personnel et ajouté le dépôt Qard. La page Billing a confirmé 0/250 minutes M2 utilisées et la facturation payante désactivée. Le fichier racine `codemagic.yaml` utilise le quota M2, une limite de 25 minutes, aucun déclencheur automatique, aucun secret et aucune publication. Il lance le même script de vérification du simulateur avec le test UI public activé.

La branche `codex/qard-ios-migration` a été poussée au commit `670a28c`. `vercel.json` désactive les déploiements Git uniquement pour cette branche afin de préserver la production. Source : [configuration Git Vercel](https://vercel.com/docs/project-configuration/git-configuration).

Build réussi : [Codemagic 6b325e102ec2fb6a1d46912d](https://codemagic.io/app/6b325ccd8462d672cc3b7dbd/build/6b325e102ec2fb6a1d46912d). Cinq tests natifs et un test UI public, zéro échec, `TEST SUCCEEDED`. Compilation/tests : 8 min 12 s. La capture annoncée dans le `.xcresult` n’est pas encore comparée ; aucun test sur iPhone physique.

Apple Developer et App Store Connect sont connectés. L’abonnement individuel actif et le véritable Team ID ont été observés dans la page Membership ; l’ancienne valeur fournie a été corrigée dans `Local.xcconfig`, ignoré par Git. Le propriétaire a créé et ajouté la clé `Qard Codemagic`, puis un certificat `qard_distribution` (production). Un premier certificat a été retiré de Codemagic sur sa demande, sans révocation Apple ; ne pas créer d’autres doublons. Aucun contenu de clé ni mot de passe n’est stocké dans le dépôt. Aucune app n’existe encore dans App Store Connect au dernier contrôle.

## Export signé préparé, non lancé

`ios-signed-preview` utilise uniquement les identités déjà configurées via `environment.ios_signing` : distribution App Store, bundle `app.myqard.ios`. Il n’utilise pas la clé API dans son script, ne crée aucun certificat/profil et ne possède aucune section `publishing`. Aucun déclencheur automatique. Mac M2, plafond de 25 minutes, facturation payante à laisser désactivée.

Avant lancement :

1. Enregistrer l’App ID `app.myqard.ios` / Qard dans l’équipe vérifiée, avec Associated Domains requis par les entitlements existants. Le formulaire de confirmation est préparé, pas encore soumis. Aucune association serveur n’est activée par cette seule option.
2. Créer un profil App Store pour cet identifiant et le certificat **actuel**, puis l’importer dans Codemagic. Vérifier l’indicateur de certificat compatible ; le premier certificat retiré ne doit pas être sélectionné.
3. Créer ensuite la fiche App Store Connect avant tout envoi TestFlight.
4. Lancer manuellement `ios-signed-preview` après ces vérifications. Le script refuse un export autre que local/App Store interne, contrôle l’identifiant et le numéro du paquet, et vérifie la signature de l’archive.

Le numéro `QARD_BUILD_NUMBER=1` est réservé au premier envoi ; l’incrémenter avant chaque nouvel envoi. Un IPA marqué `testFlightInternalTestingOnly` reste réservé aux testeurs internes. Il ne s’installe pas en téléchargeant directement le fichier sur l’iPhone : il doit ensuite être envoyé à TestFlight après autorisation. Le workflow actuel n’effectue **aucun envoi**. Sources : [signature Codemagic](https://docs.codemagic.io/yaml-code-signing/signing-ios/), [build natif](https://docs.codemagic.io/yaml-quick-start/building-a-native-ios-app/).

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
