# Qard iOS

Prototype technique de fidélité basé sur le Web `932df8fbcf48843add1df0b277e48362f3b2adc3`.
**Compilation et six tests réussis sur simulateur Apple ; pas encore installé sur iPhone, migration non validée.**

Le Swift réutilise le site Next existant dans WKWebView ; les intégrations natives sont dans `Qard/`. Aucun écran Web ni backend n’a été modifié. Google OAuth, signature, association des domaines, validation visuelle et conformité de publication restent ouverts. Voir [architecture](../../docs/ios/ARCHITECTURE.md), [validation](../../docs/ios/VALIDATION.md) et [parcours sans Mac personnel](../../docs/ios/CLOUD-BUILD.md).

## Vérifications depuis Linux

Depuis la racine du dépôt avec Node 22 et les dépendances existantes :

```sh
python3 scripts/ios/check-project.py
node scripts/ios/inventory.mjs --verify
node scripts/ios/check-bridge.mjs
node scripts/ios/check-compare.mjs
```

Ces contrôles ne compilent pas Swift. Pour régénérer les ressources à partir des sources Qard, exécuter `node scripts/ios/prepare-resources.mjs`. Le projet Xcode se régénère avec `python3 scripts/ios/generate-project.py` ; les personnalisations locales vont dans `Configuration/Local.xcconfig`, ignoré par Git. Ne pas régénérer l’inventaire Web pendant une comparaison : il représente la référence d’origine.

## Compilation Apple, locale ou distante

Ouvrir `Qard.xcodeproj`, schéma `Qard`. Le SDK provient de Xcode, pas d’une installation Linux. Choisir un simulateur installé :

```sh
xcrun simctl list devices available
QARD_SIMULATOR_ID=<identifiant-réel> bash scripts/ios/build-simulator.sh
```

Sur un runner Mac propre, `bash scripts/ios/verify-on-mac.sh` choisit un iPhone disponible, vérifie le projet, compile et exécute XCTest. `QARD_RUN_UI=true` ajoute le parcours public accueil → connexion et une capture réelle dans le `.xcresult`. Ce parcours ne crée aucun compte. `QARD_HOST` désigne le serveur HTTPS Qard ; choisir un déploiement immuable dont le commit a été vérifié pour la comparaison. Le défaut `myqard.vercel.app` est mutable : il ne prouve pas l’identité de version.

Le workflow `.github/workflows/ios-verify.yml` prépare ce même parcours sur GitHub Actions. Il ne se lance ni au push ni sur un calendrier. Aucun certificat ni secret Apple n’est nécessaire pour le simulateur. Ce workflow GitHub reste non activé. Le premier build Codemagic a réussi : cinq tests natifs et le parcours public accueil → connexion. Voir `CLOUD-BUILD.md` pour les preuves et limites.

## iPhone physique

Une app de simulateur ne s’installe pas sur un iPhone. Un export signé exige un identifiant d’app enregistré, le vrai Team ID, un certificat et son profil. Ne mettre aucune clé ni aucun profil dans le dépôt ou le chat. `ios-signed-preview` prépare un IPA destiné aux tests internes TestFlight, avec les identités déjà enregistrées dans Codemagic. Ce workflow manuel ne crée aucun certificat et ne publie rien. Le profil App Store Qard et un premier export signé ont été vérifiés. Après accord pour poursuivre vers TestFlight, `ios-testflight-internal` reconstruit le paquet (build 2) et l’envoie à Apple avec l’intégration existante. Il ne soumet ni à la bêta externe ni à la publication App Store ; les testeurs internes sont configurés dans App Store Connect. Incrémenter le numéro avant un nouvel envoi.

## Captures

`scripts/ios/capture-simulator.sh` capture un écran réel du simulateur Apple. `scripts/ios/capture-context.js` relève le viewport et les rectangles depuis l’inspecteur, sans lire les champs. Les comparaisons utilisent `scripts/ios/compare.mjs` et un fichier de paire renseigné avec de vraies captures. Toutes les contraintes sont détaillées dans [VALIDATION.md](../../docs/ios/VALIDATION.md).
