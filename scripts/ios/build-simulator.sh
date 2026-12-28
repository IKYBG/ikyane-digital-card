#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "$(uname -s)" != Darwin ]] || ! command -v xcodebuild >/dev/null; then
  echo 'BLOQUÉ : ce script exige un Mac avec Xcode. Aucun build iOS exécuté.' >&2
  exit 2
fi
: "${QARD_SIMULATOR_ID:?Choisir un simulateur existant avec xcrun simctl list devices available.}"
xcodebuild -version
xcodebuild -project native/ios/Qard.xcodeproj -scheme Qard -configuration Debug \
  -destination "platform=iOS Simulator,id=$QARD_SIMULATOR_ID" \
  -derivedDataPath native/ios/DerivedData CODE_SIGNING_ALLOWED=NO build test \
  -only-testing:QardTests -resultBundlePath "native/ios/build/verification-$(date +%Y%m%d-%H%M%S).xcresult"
