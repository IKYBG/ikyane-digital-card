#!/usr/bin/env python3
"""Structural checks only: this is NOT a Swift compiler or Xcode validation."""
from pathlib import Path
import hashlib, json, plistlib, re, xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[2]
ios = root / 'native/ios'
text = (ios / 'Qard.xcodeproj/project.pbxproj').read_text()
text = re.sub(r'//[^\n]*', '', text)
tokens = re.findall(r'"(?:\\.|[^"\\])*"|[{}()=;,]|[^\s{}()=;,]+', text)
position = 0

def take(expected=None):
    global position
    if position >= len(tokens): raise ValueError('Unexpected end of project')
    token = tokens[position]; position += 1
    if expected is not None and token != expected: raise ValueError(f'Expected {expected}, found {token}')
    return token

def parse():
    token = take()
    if token == '{':
        value = {}
        while tokens[position] != '}':
            key = parse(); take('='); item = parse(); take(';')
            if key in value: raise ValueError('Duplicate project key')
            value[key] = item
        take('}'); return value
    if token == '(':
        value = []
        while tokens[position] != ')':
            value.append(parse())
            if tokens[position] != ')': take(',')
        take(')'); return value
    return json.loads(token) if token.startswith('"') else token

project = parse()
assert position == len(tokens), 'Trailing project content'
objects = project['objects']
assert objects[project['rootObject']]['isa'] == 'PBXProject'
references = {'fileRef','buildConfigurationList','baseConfigurationReference','productReference','mainGroup','productRefGroup','target','targetProxy','containerPortal','remoteGlobalIDString'}
arrays = {'children','buildPhases','buildRules','dependencies','files','buildConfigurations','targets'}
for ident, obj in objects.items():
    for key, value in obj.items():
        if key in references: assert value in objects, (ident, key, value)
        if key in arrays:
            for ref in value: assert ref in objects, (ident, key, ref)
    if obj['isa'] == 'PBXFileReference' and obj.get('sourceTree') == '<group>':
        assert (ios / obj['path']).exists(), f"Missing source/resource: {obj['path']}"

for file in [ios/'Info.plist',ios/'Qard.entitlements',ios/'Resources/PrivacyInfo.xcprivacy']:
    with file.open('rb') as stream: plistlib.load(stream)
info = plistlib.loads((ios/'Info.plist').read_bytes())
assert info['UISupportedInterfaceOrientations'] == ['UIInterfaceOrientationPortrait'], 'Qard must stay in portrait on iPhone'
assert set(info['UISupportedInterfaceOrientations~ipad']) == {'UIInterfaceOrientationPortrait', 'UIInterfaceOrientationPortraitUpsideDown', 'UIInterfaceOrientationLandscapeLeft', 'UIInterfaceOrientationLandscapeRight'}, 'All four iPad orientations required for multitasking (Apple 90474)'
scheme = ET.parse(ios/'Qard.xcodeproj/xcshareddata/xcschemes/Qard.xcscheme')
for ref in scheme.findall('.//BuildableReference'):
    assert objects[ref.attrib['BlueprintIdentifier']]['isa'] == 'PBXNativeTarget'
for weight in (400,500,600,700):
    original = root / f'public/fonts/dm-sans-{weight}.woff2'
    # Resolve original file from the resource preparation script's exact source directory.
    candidates = list((root/'public').rglob(f'dm-sans-{weight}.woff2'))
    assert len(candidates) == 1, f'Ambiguous font source: {weight}'
    assert candidates[0].read_bytes() == (ios/f'Resources/dm-sans-{weight}.woff2').read_bytes(), 'Font modified'
assets = ios/'Resources/Assets.xcassets/AppIcon.appiconset'
for entry in json.loads((assets/'Contents.json').read_text())['images']:
    if 'filename' in entry: assert (assets/entry['filename']).is_file()
print(f'Structure OK: {len(objects)} project objects, resources, scheme, plists, original fonts. Swift NOT compiled.')
