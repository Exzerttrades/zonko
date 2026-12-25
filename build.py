"""Builds dist/ and marketplace.json from zonko/. Run it after every change, with a new version in plugin.json."""
import hashlib, json, pathlib, zipfile

ROOT = pathlib.Path(__file__).parent
DIST = ROOT / 'dist'
manifest = json.loads((ROOT / 'zonko/.claude-plugin/plugin.json').read_text())


def pack(name, folder):
    DIST.mkdir(exist_ok=True)
    with zipfile.ZipFile(DIST / name, 'w', zipfile.ZIP_DEFLATED) as out:
        for path in sorted((ROOT / folder).rglob('*')):
            inside = path.relative_to(ROOT)
            if path.is_file() and 'tests' not in inside.parts:
                # A fixed date, so the same files always give the same zip.
                out.writestr(zipfile.ZipInfo(inside.as_posix(), (2026, 1, 1, 0, 0, 0)), path.read_bytes(), zipfile.ZIP_DEFLATED)
    return hashlib.sha256((DIST / name).read_bytes()).hexdigest()


(ROOT / 'README.md').write_text((ROOT / 'zonko/README.md').read_text())  # GitHub shows this one
name = f"zonko-{manifest['version']}.zip"
digest = pack(name, 'zonko')
pack('zonko-windows.zip', 'windows')
raw = manifest['repository'].replace('github.com', 'raw.githubusercontent.com') + '/main/dist/'
entry = {'name': 'zonko', 'description': manifest['description'], 'source': {'source': 'archive', 'url': raw + name, 'sha256': digest}}
catalog = {'name': 'zonko', 'owner': {'name': 'Zonko'}, 'description': 'Zonko for Claude Code', 'plugins': [entry]}
(ROOT / 'marketplace.json').write_text(json.dumps(catalog, indent=2) + '\n')
print(name, digest)
