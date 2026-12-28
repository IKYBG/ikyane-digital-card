#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "$(uname -s)" != Darwin ]] || ! command -v xcodebuild >/dev/null; then
  echo 'BLOQUÉ : un runner macOS avec Xcode est nécessaire. Aucun build iOS exécuté.' >&2
  exit 2
fi
mkdir -p native/ios/build
python3 scripts/ios/check-project.py
python3 - <<'PY'
import os, re
host = os.environ.get('QARD_HOST', 'myqard.vercel.app')
if len(host) > 253 or not re.fullmatch(r'[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?', host) or '.' not in host or '..' in host:
    raise SystemExit('QARD_HOST doit être un nom DNS, sans chemin, port ni syntaxe xcconfig.')
with open('native/ios/Configuration/Local.xcconfig', 'x') as out:
    out.write('QARD_HOST = ' + host + '\n')
PY
trap 'rm -f native/ios/Configuration/Local.xcconfig' EXIT
xcodebuild -version | tee native/ios/build/xcode-version.txt
xcodebuild -showsdks > native/ios/build/sdks.txt
xcodebuild -list -project native/ios/Qard.xcodeproj > native/ios/build/project.txt
xcrun simctl list devices available --json > native/ios/build/simulators.json
QARD_SIMULATOR_ID="$(python3 - <<'PY'
import json, re
with open('native/ios/build/simulators.json') as f: data = json.load(f)
candidates = [(tuple(int(x) for x in re.findall(r'\d+', runtime)), device['name'], device['udid'])
    for runtime, devices in data['devices'].items() if '.iOS-' in runtime
    for device in devices if device.get('isAvailable') and device['name'].startswith('iPhone')]
if not candidates: raise SystemExit('Aucun simulateur iPhone disponible sur ce runner.')
print(sorted(candidates)[-1][2])
PY
)"
export QARD_SIMULATOR_ID
python3 - <<'PY'
import json, os, subprocess
from pathlib import Path
Path('native/ios/build/run-context.json').write_text(json.dumps({
    'nativeRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
    'host': os.environ.get('QARD_HOST', 'myqard.vercel.app'),
    'simulator': os.environ['QARD_SIMULATOR_ID'],
    'webRevision': 'UNVERIFIED — verify the served deployment separately',
    'purpose': 'Native compilation and smoke test, not visual fidelity validation',
}, indent=2))
PY
xcrun simctl boot "$QARD_SIMULATOR_ID" 2>/dev/null || true
xcrun simctl bootstatus "$QARD_SIMULATOR_ID" -b
selection=(-only-testing:QardTests)
if [[ "${QARD_RUN_UI:-false}" == true ]]; then selection+=(-only-testing:QardUITests); fi
xcodebuild -project native/ios/Qard.xcodeproj -scheme Qard -configuration Debug \
  -destination "platform=iOS Simulator,id=$QARD_SIMULATOR_ID" \
  -derivedDataPath native/ios/DerivedData CODE_SIGNING_ALLOWED=NO \
  -resultBundlePath "native/ios/build/verification-$(date +%Y%m%d-%H%M%S).xcresult" \
  "${selection[@]}" build test 2>&1 | tee native/ios/build/xcodebuild.txt
# This does not produce a signed iPhone IPA or submit to TestFlight/App Store.
