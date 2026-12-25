# Aperçu animé — 21 décembre 2026

Demande : conserver l’animation de l’aperçu et corriger les saccades signalées sur Safari iPhone. Le remplacement par un simple fondu n’était pas conforme à l’intention de l’utilisateur.

## Observation et correction

Le contrôle local a reproduit une ouverture où `.preview-loading` restait présent pendant presque toute l’animation, même après préchargement de l’import. Le wrapper `next/dynamic` pouvait encore suspendre à son premier montage. L’aperçu utilise maintenant directement le composant importé résolu, conservé en cache de code. Le bouton attend la disponibilité du composant et du tracé avant de monter le dialogue ; il expose son état occupé et un message de reprise en cas d’échec du module.

L’aperçu retrouve un agrandissement de 0,96 à 1 et une remontée de 12 px sur 280 ms. La fermeture descend de 8 px et réduit à 0,97 sur 200 ms. Une seule piste transform/opacity anime le dialogue entier, sans morphing de dimensions ni animations spatiales imbriquées. Le départ est libéré après showModal et deux requestAnimationFrame, avec annulation au démontage. Les ornements sont en pause pendant la transition, puis reprennent. Le flip de la carte n’est pas modifié.

## Vérification

92 tests passés, lint et build de production valides. Quatre nouveaux tests couvrent l’ordre d’ouverture native, l’annulation avant animation, la reprise des ornements et la réduction des animations. Contrôle local Chromium : carte présente dès le premier échantillon de dialogue, aucun écran de chargement intermédiaire ; plusieurs valeurs intermédiaires de transformation à l’ouverture et à la fermeture ; suppression du dialogue en fin de fermeture et retour du focus au déclencheur.

Les échantillons DOM prouvent ces états, pas une cadence garantie sur un téléphone. La fluidité physique Safari iPhone n’est pas vérifiée par ce contrôle. La session authentifiée du dashboard était accessible lors de cette reprise.
