#!/usr/bin/env bash
# Uses existing Codemagic signing identities; does not create/revoke credentials
# or upload to Apple. A matching App Store profile must already be configured.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "$(uname -s)" != Darwin ]] || ! command -v xcode-project >/dev/null; then
  echo 'BLOQUÉ : runner macOS Codemagic requis. Aucun IPA produit.' >&2
  exit 2
fi
python3 scripts/ios/check-project.py
python3 - <<'PY'
import os, re
host = os.environ.get('QARD_HOST', '')
team = os.environ.get('QARD_TEAM_ID', '')
number = os.environ.get('QARD_BUILD_NUMBER', '')
if len(host) > 253 or not re.fullmatch(r'[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?', host) or '.' not in host or '..' in host:
    raise SystemExit('QARD_HOST doit être un nom DNS valide.')
if not re.fullmatch(r'[A-Z0-9]{10}', team):
    raise SystemExit('QARD_TEAM_ID invalide.')
if not re.fullmatch(r'[1-9][0-9]{0,3}', number):
    raise SystemExit('QARD_BUILD_NUMBER doit être compris entre 1 et 9999.')
# Never overwrite a developer's local config. Remove only the file we create.
with open('native/ios/Configuration/Local.xcconfig', 'x') as out:
    out.write(f'QARD_HOST = {host}\nDEVELOPMENT_TEAM = {team}\n')
PY
trap 'rm -f native/ios/Configuration/Local.xcconfig' EXIT
mkdir -p native/ios/build
xcodebuild -version
xcode-project use-profiles --project native/ios/Qard.xcodeproj \
  --archive-method app-store \
  --export-options-plist native/ios/build/export-options.plist \
  --custom-export-options '{"destination":"export","testFlightInternalTestingOnly":true}'
python3 - <<'PY'
import plistlib
with open('native/ios/build/export-options.plist','rb') as f: options = plistlib.load(f)
if options.get('destination') != 'export' or options.get('testFlightInternalTestingOnly') is not True:
    raise SystemExit('Export local pour tests internes uniquement requis.')
if options.get('method') not in ('app-store', 'app-store-connect'):
    raise SystemExit('Un profil App Store est requis.')
if 'app.myqard.ios' not in options.get('provisioningProfiles', {}):
    raise SystemExit('Profil de signature Qard absent : configurer le profil dans Codemagic.')
PY
push_args=""
if [[ "${QARD_PUSH_ENABLED:-false}" == "true" ]]; then
  # Preserve the associated domains and only require APNs with a renewed profile.
  cp native/ios/Qard.entitlements native/ios/build/QardPush.entitlements
  /usr/libexec/PlistBuddy -c 'Add :aps-environment string production' native/ios/build/QardPush.entitlements
  push_args=" CODE_SIGN_ENTITLEMENTS=build/QardPush.entitlements SWIFT_ACTIVE_COMPILATION_CONDITIONS=QARD_FRIEND_PUSH"
fi
xcode-project build-ipa --project native/ios/Qard.xcodeproj --scheme Qard \
  --config Release --archive-directory native/ios/build/archive \
  --ipa-directory native/ios/build/ipa \
  --export-options-plist native/ios/build/export-options.plist \
  --archive-xcargs "COMPILER_INDEX_STORE_ENABLE=NO CURRENT_PROJECT_VERSION=$QARD_BUILD_NUMBER$push_args" \
  --no-show-build-settings 2>&1 | tee native/ios/build/signed-build.txt
python3 - <<'PY'
import json, os, plistlib, subprocess, zipfile
from pathlib import Path
ipas = list(Path('native/ios/build/ipa').glob('*.ipa'))
if len(ipas) != 1: raise SystemExit('Un seul IPA attendu.')
with zipfile.ZipFile(ipas[0]) as z:
    infos = [p for p in z.namelist() if p.startswith('Payload/') and p.endswith('.app/Info.plist') and p.count('/') == 2]
    if len(infos) != 1: raise SystemExit('Application principale introuvable.')
    info = plistlib.loads(z.read(infos[0]))
if info.get('CFBundleIdentifier') != 'app.myqard.ios' or info.get('CFBundleVersion') != os.environ['QARD_BUILD_NUMBER']:
    raise SystemExit('Identifiant ou numéro du paquet inattendu.')
if info.get('UISupportedInterfaceOrientations') != ['UIInterfaceOrientationPortrait']:
    raise SystemExit('Le paquet iPhone doit rester en mode portrait.')
apps = list(Path('native/ios/build/archive').glob('*.xcarchive/Products/Applications/Qard.app'))
if len(apps) != 1: raise SystemExit('Archive Qard introuvable.')
subprocess.run(['codesign', '--verify', '--deep', '--strict', str(apps[0])], check=True)
if os.environ.get('QARD_PUSH_ENABLED') == 'true':
    entitlements = subprocess.check_output(['codesign', '-d', '--entitlements', ':-', str(apps[0])])
    if plistlib.loads(entitlements).get('aps-environment') != 'production':
        raise SystemExit('Profil Apple sans notifications de production.')
Path('native/ios/build/signed-context.json').write_text(json.dumps({
    'nativeRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
    'bundleIdentifier': info['CFBundleIdentifier'], 'buildNumber': info['CFBundleVersion'],
    'host': os.environ['QARD_HOST'], 'webRevision': 'UNVERIFIED',
    'export': 'TestFlight internal only; NOT uploaded',
    'xcode': subprocess.check_output(['xcodebuild', '-version'], text=True).strip(),
}, indent=2))
print('IPA signé exporté ; aucun envoi Apple, aucune installation iPhone effectuée.')
PY
