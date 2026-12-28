# Qard iOS — décision et limites, 28 décembre 2026

**État : prototype technique implémenté, migration non validée.** Base Web : `932df8fbcf48843add1df0b277e48362f3b2adc3`. L’utilisateur exige la conservation du rendu et a confirmé ne pas disposer de Mac. Aucun build Apple, achat, publication ni compte créé pendant ce travail.

## Comparaison des options

| Solution | Réutilisation du rendu Qard | Coût / risque principal | Conclusion pour ce lot |
|---|---|---|---|
| SwiftUI | Données et images seulement | Refaire DOM, CSS, filtres, canvas, géométrie et animations | Ne satisfait pas la réutilisation exacte du code |
| UIKit intégral | Données et images seulement | Même réécriture, davantage de contrôle manuel | Non retenu pour reconstruire les écrans |
| React Native / Expo natif | Logique TypeScript, pas le CSS/DOM | Nouvelles primitives et moteur de mise en page | Risque élevé d’écarts visuels |
| Expo DOM | Composants DOM réutilisables | SPA, pas de support direct de RSC ; navigation/états à restructurer | Possible évolution, pas un emballage direct de Next |
| Capacitor avec bundle local | DOM et CSS réutilisables | Extraire un client autonome et remplacer les dépendances serveur | Candidat de production si un client local devient nécessaire |
| Capacitor avec `server.url` | Site courant | Option documentée pour le rechargement de développement | Non utilisé comme architecture de production |
| UIKit + WKWebView dédié | Même HTML, CSS, assets, JS et serveur | Réseau au démarrage, OAuth, validation Apple et comportement WebKit | Prototype de fidélité et d’intégration de ce lot |

React Native rend des primitives natives, pas les éléments HTML actuels : [documentation officielle](https://reactnative.dev/docs/intro-react-native-components). Expo indique explicitement les limites RSC et SPA de ses [DOM components](https://docs.expo.dev/guides/dom-components/). Capacitor documente `server.url` comme destiné au live reload, pas à la production : [configuration](https://capacitorjs.com/docs/config).

Le Next installé exclut d’un export statique les cookies, routes dynamiques non générées, Proxy et handlers utilisant la requête (`node_modules/next/dist/docs/01-app/02-guides/static-exports.md`). Qard utilise ces mécanismes pour sessions, profils privés, liens publics et API. Un `output: export` ajouté sans autre travail casserait ces flux.

## Décision bornée

Le projet Swift charge le serveur Qard dans un unique WKWebView et réutilise tous les écrans Web. Cela maximise la réutilisation, **sans prouver l’identité du rendu** : WebKit, hauteur disponible, clavier et rasterisation restent à comparer. Cette décision n’est pas un engagement à soumettre une simple enveloppe Web. Le risque de rejet 4.2 demeure ; le partage et le téléchargement seuls ne garantissent pas une valeur native suffisante. Si les tests ou la revue exigent un bundle local, il faudra extraire un client DOM partagé et ses accès aux données, avant de déclarer l’architecture de production validée.

## Ce qui est implémenté

- Projet Xcode, app, tests XCTest et test UI préparés ; aucune dépendance Swift tierce.
- Rendu Web existant ; aucune modification des fichiers `app`, `components`, `lib`, `public`, `types` de la référence.
- Pont natif limité au partage, uniquement pour le frame principal et l’origine exacte. Aucun accès aux tokens, aucune exécution native arbitraire.
- Partage URL/QR/fichier avec annulation distincte d’un échec ; export natif par WKDownload et dossier temporaire nettoyé.
- Sélecteur de photos système fourni par WebKit ; recadrage/upload existants conservés dans le Web.
- Liens externes dans Safari système ; téléphone et email délégués au système.
- Universal Links reçus pour `/u/*` et `/auth/callback` ; génération de l’association prête, activation non effectuée.
- Données WebKit persistantes ; aucune copie de session vers un stockage natif maison. [Comportement officiel](https://developer.apple.com/documentation/webkit/wkwebsitedatastore).
- Reprise réseau explicite, sans rechargement automatique d’un formulaire ; avertissement si le processus WebKit a été perdu. Écran local de récupération basé sur les CSS/polices Qard. Protection de l’aperçu dans le sélecteur d’apps.

## Différences techniques et limites ouvertes

Le viewport natif est contraint à la safe area iOS ; ses dimensions doivent être mesurées avant comparaison. Aucun ajustement de zoom ou de taille de police n’est injecté. Les gestes de retour natifs sont désactivés pour éviter leur conflit avec le retournement de carte ; la navigation Qard conserve ses contrôles. Les panneaux système de partage, de photo et d’erreur sont des exceptions natives explicites.

Google OAuth reste **non intégré** : ouvrir sa redirection dans Safari ne transporte pas les cookies PKCE de WKWebView. Le prototype affiche cette limite au lieu de promettre une connexion. La connexion email, la confirmation et la récupération utilisent les routes existantes, mais ne sont pas validées sur iOS. Universal Links nécessitent le vrai Team ID, le bundle enregistré, un profil signé et le fichier AASA hébergé. Les limites réseau incluent le démarrage hors ligne : il y a récupération, pas un éditeur hors ligne. Aucune sauvegarde hors ligne de données personnelles n’a été ajoutée.

## Retours de terrain étudiés

- Un [ticket Capacitor sur le clavier et la reprise](https://github.com/ionic-team/capacitor-plugins/issues/2565) décrit un viewport restant réduit après interruption. Conséquence : pas de redimensionnement manuel sur timer ; tester clavier + arrière-plan + reprise.
- Un [ticket sur la safe area clavier](https://github.com/ionic-team/capacitor/issues/8329) montre que des correctifs de viewport peuvent se cumuler. Conséquence : mesurer les insets, ne pas ajouter simultanément une compensation native et CSS.
- Un [retour de développeur Next vers iOS](https://www.reddit.com/r/appledevelopers/comments/1xsdt1q/bringing_an_existing_nextjs_social_platform_to/) évoque les difficultés de cookies et l’importance d’une vraie intégration. Témoignage, pas garantie de conformité.
- Une [discussion Apple Developer Forums](https://developer.apple.com/forums/thread/859423) illustre l’incertitude d’approbation d’une WebView même avec des fonctions natives. Les réponses du forum ne constituent pas une décision App Review.

## Conditions avant adoption / soumission

Compiler avec un SDK accepté, tester les 127 états, vérifier les sessions et erreurs sur un compte jetable, comparer les captures et animations sur plusieurs iPhone, résoudre OAuth et les besoins Apple applicables. Aucune différence visuelle évitable ne peut être acceptée sans preuve. La seule présence du projet Xcode n’est pas un build réussi.
