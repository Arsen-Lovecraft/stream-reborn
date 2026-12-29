"""Reproducible, runtime-only ZIP with the manifest at archive root."""
from pathlib import Path
import json
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

base = Path(__file__).resolve().parent
src = base / 'extension'
archive = base / 'twitch-reborn.zip'
manifest = json.loads((src / 'manifest.json').read_text(encoding='utf-8'))
assert manifest['manifest_version'] == 3
assert manifest['permissions'] == ['storage'] and 'host_permissions' not in manifest
files = ['manifest.json', *manifest['icons'].values(), manifest['action']['default_popup'],
         'popup.css', 'popup.js', 'barricade.svg', 'paper.svg', 'icon.svg']
for script in manifest['content_scripts']:
    assert script['matches'] == ['https://*.twitch.tv/*'] and script['all_frames']
    files.extend(script['css'] + script['js'])
assert set(files) == {path.name for path in src.iterdir() if path.is_file()}

with ZipFile(archive, 'w') as bundle:
    for name in sorted(files):
        info = ZipInfo(name)
        info.external_attr = 0o644 << 16
        bundle.writestr(info, (src/name).read_bytes(), compress_type=ZIP_DEFLATED)

with ZipFile(archive) as check:
    assert check.testzip() is None
    assert len(files) == len(set(files)) == len(check.namelist())
    assert all(check.read(name) == (src/name).read_bytes() for name in files)

print(f'{archive.name} verified: {len(files)} files, {archive.stat().st_size} bytes')
