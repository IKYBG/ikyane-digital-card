# Validation de la migration iOS

État au 28 décembre 2026 : **compilation Apple et six tests réussis, migration non validée**. Aucune installation iPhone ni paire de comparaison Web/iOS inspectée. Aucune app publiée. Le premier build Codemagic a réussi ; voir `CLOUD-BUILD.md`.

## Premier résultat Apple

Build `6b325e102ec2fb6a1d46912d`, révision native `670a28c` : le journal affiche `TEST SUCCEEDED`, cinq tests QardTests et un test QardUITests, zéro échec. Le parcours UI ouvre la page de connexion ; il ne valide pas une authentification ni le dashboard. L’étape de compilation/tests a duré 8 min 12 s. Le journal annonce une capture `login-ios-real` dans le `.xcresult`, non encore extraite ni comparée. Il mentionne iOS 27.2 ; les avertissements de mesure système/WebPrivacy restent distincts des tests passés. La révision Web servie n’est pas attestée.

Le certificat Apple Distribution est visible dans Codemagic après création par le propriétaire. L’identifiant `app.myqard.ios` est préparé sur Apple, pas encore enregistré lors de ce contrôle. Le nouveau workflow signé est préparé mais non exécuté ; aucun profil App Store Qard n’a encore été ajouté.

## Référence préservée

Le Web de référence est `932df8fbcf48843add1df0b277e48362f3b2adc3`, également observé sur `origin/main` pendant cette séance. Travail isolé dans `codex/qard-ios-migration`. Les 362 fichiers recensés dans `web-baseline.json` restent identiques. Les ajouts iOS sont dans `native/ios`, `scripts/ios`, `docs/ios` et les workflows manuels. `vercel.json` exclut uniquement la branche iOS des déploiements Git ; `codemagic.yaml` configure le premier test distant.

## Contrôles effectués sur Linux

| Contrôle | Résultat et portée |
| --- | --- |
| Suite Web | 288 tests dans 54 fichiers réussis pendant cette préparation |
| Lint, TypeScript, build Web de production | Réussis ; aucune compilation Swift impliquée |
| Inventaire de référence | 362 fichiers inchangés |
| Structure Xcode | 69 objets, références, chemins, plist, schéma et ressources contrôlés |
| Polices embarquées | Copies identiques aux ressources Qard |
| Pont de partage JavaScript | 5 tests réussis |
| Comparateur visuel | 1 test synthétique réussi : détection d’un pixel et rejet de métadonnées incompatibles ; ce n’est pas une preuve iOS |
| Scripts et workflow | Syntaxe shell et YAML contrôlées ; déclenchement uniquement manuel |
| Exécution Apple depuis Linux | Refus explicite avec code 2 ; aucune compilation simulée |

## Observations Web réelles

Captures locales dans `outputs/ios-migration-2026-12-28/web-reference/` (artefacts de travail, non versionnés) : inscription 390×844, inscription vide après validation, connexion à 320×740, 390×844 et 430×932. Aucun compte créé ni formulaire d’authentification envoyé. Pas de débordement horizontal constaté sur les trois formats de connexion ; polices chargées.

`recovery-error-web-preview.png` montre le fichier HTML de récupération embarqué, affiché dans un navigateur. **Ce n’est pas une capture de l’app iOS.** Les captures Web d’arrière-plans animés ne sont pas synchronisées à une horloge : elles servent de référence visuelle, pas de paires de comparaison temporelle.

La session de navigateur dédiée a ensuite rencontré une erreur de connexion au serveur local, puis une restriction de l’outil sur son URL interne d’erreur. Les parcours supplémentaires et la remise à zéro du viewport ne sont pas confirmés. L’onglet initial de l’utilisateur n’a pas été modifié.

## Protocole de comparaison préparé

La matrice `validation-matrix.json` contient 127 cas à couvrir aux largeurs 320, 390 et 430. Les cas iOS restent **non exécutés**. Utiliser le même compte de test, la même révision Web servie, les mêmes ressources et un état temporel mesuré des deux côtés. Le domaine de production mutable ne suffit pas à prouver la révision servie.

1. Relever les dimensions, positions, polices et états via `capture-context.js`, sans valeurs de formulaire ni secrets.
2. Capturer réellement le simulateur avec `capture-simulator.sh`, ou l’iPhone. Conserver le modèle, la version iOS, le commit natif et la révision Web vérifiée.
3. Renseigner une copie de `pair.example.json` avec les chemins réels, la densité et les zones système exclues explicitement. Les coordonnées de régions sont des pixels CSS après normalisation.
4. Exécuter `node scripts/ios/compare.mjs pair.json outputs/comparaison-ios`.
5. Inspecter côte à côte, différences, superpositions 25/50/75 % et chaque région : géométrie, texte, couleur, image, ombre. Aucun seuil ne masque les écarts. Le code de sortie 2 signifie des différences, 1 une entrée invalide.
6. Documenter séparément l’anticrénelage et les écarts géométriques. Rejouer les interactions et filmer les transitions synchronisées : une capture identique ne valide pas la fluidité.

Les métadonnées sont déclaratives, pas une attestation automatique de provenance. Le comparateur refuse une capture déclarée « navigateur » du côté iOS ; il ne peut pas prouver à lui seul l’origine d’un fichier.

## Reste à valider

- Étendre les tests iOS au-delà des six tests initiaux, extraire et inspecter les captures Apple.
- Configurer signature et bundle enregistrés, utiliser le Team ID désormais vérifié dans Apple, puis installer sur l’iPhone. Le Team ID seul ne permet pas l’installation.
- Vérifier sur iPhone l’ouverture de la fenêtre système Apple ou Google, son annulation et le retour à Qard. Vérifier la première inscription, le retour au tableau de bord, la connexion classique, l’expiration, la déconnexion et la récupération.
- Activer les Universal Links après association vérifiée du domaine et de l’app ; aucune association serveur n’a été publiée.
- Tester photos, partages, fichiers, interruptions, réseau lent/hors ligne, clavier et accessibilité sur iOS.
- Comparer les 127 cas, les animations, couleurs de bannières, motifs et états secondaires avec des captures Apple réelles ; mesurer performances et mémoire.
- Traiter les points App Store de `APPLE-READINESS.md`, dont fonctionnalité minimale, confidentialité, connexion, suppression de compte et éventuels achats.

Le premier build Codemagic a réussi : voir `CLOUD-BUILD.md`. Le workflow GitHub alternatif reste non activé. Aucun coût supplémentaire ni envoi TestFlight n’est autorisé par cette préparation.
