"""Reproducible extension ZIP with the manifest and MIT license at archive root."""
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
files.extend(f'_locales/{lang}/messages.json' for lang in ('en', 'ru'))
assert set(files) == {p.relative_to(src).as_posix() for p in src.rglob('*') if p.is_file()}
entries = {name: src / name for name in files}
entries['LICENSE'] = base / 'LICENSE'

with ZipFile(archive, 'w') as bundle:
    for name, path in sorted(entries.items()):
        info = ZipInfo(name)
        info.external_attr = 0o644 << 16
        bundle.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED)

with ZipFile(archive) as check:
    assert check.testzip() is None
    assert len(files) + 1 == len(entries) == len(check.namelist())
    assert all(check.read(name) == path.read_bytes() for name, path in entries.items())

print(f'{archive.name} verified: {len(entries)} files, {archive.stat().st_size} bytes')
