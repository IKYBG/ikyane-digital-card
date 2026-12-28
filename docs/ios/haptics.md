# Retours haptiques — 28 décembre 2026

- Selection : nouvel onglet de navigation, rubrique du profil, Motif/Thème, nouveau style essayé. Retoucher le même choix reste silencieux.
- Soft, intensité 0,45 : retournement manuel de carte, ouverture de l’aperçu ou de Tous les liens, feuille de partage native.
- Light, intensité 0,5 : copie du lien QR réussie.
- Success : style effectivement enregistré. Error : réponse d’échec de cet enregistrement.
- Pas de Medium par défaut, pas de vibration de défilement/chargement, pas de retour lors d’un retournement programmatique. Warning disponible mais non déclenché sans situation précise.

La capacité native est limitée à six valeurs explicites, origine Qard et frame principale. Le JavaScript exige une interaction préalable et une page visible ; iOS exige une application active et borne les retours à un toutes les 180 ms. Une erreur haptique ne bloque jamais l’action. Les anciennes versions natives et le navigateur restent silencieux.

Référence UIKit : https://developer.apple.com/documentation/uikit/uifeedbackgenerator

Validation Linux : tests du bridge (origine, iframe, activité, visibilité, répétition, rejet), tests du helper, tests applicatifs, lint, TypeScript, build web et structure du projet iOS. Compilation Swift et sensations physiques restent à vérifier avec un nouveau build Codemagic/TestFlight ; la publication web seule ne met pas à jour le bridge embarqué.
