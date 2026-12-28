#!/usr/bin/env bash
set -euo pipefail
if [[ "$(uname -s)" != Darwin ]] || ! command -v xcrun >/dev/null; then
  echo 'BLOQUÉ : aucune capture iOS possible sans simulateur Apple.' >&2
  exit 2
fi
: "${QARD_SIMULATOR_ID:?Identifiant du simulateur requis.}"
: "${1:?Indiquer le chemin PNG de sortie.}"
# Capture only the current, manually verified screen; does not launch/change accounts.
xcrun simctl io "$QARD_SIMULATOR_ID" screenshot "$1"
