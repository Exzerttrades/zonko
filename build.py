"""Builds dist/ and marketplace.json from zonko/. Run it after every change, with a new version in plugin.json."""
import hashlib, json, pathlib, re, subprocess, sys, zipfile

ROOT = pathlib.Path(__file__).parent
DIST = ROOT / 'dist'

# Nothing goes out with a personal address in it, in the files or in the author details.
EMAIL = re.compile(rb'[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}')
FINE = re.compile(rb'@(zonko\.invalid|users\.noreply\.github\.com)$|^noreply@|@example\.|\.(js|ts|svg|png|json|function|command)$')


def no_personal_email():
    git = lambda *a: subprocess.run(['git', '-C', str(ROOT), *a], capture_output=True, check=True).stdout
    found = {f'author or committer: {a.decode()}' for a in git('log', '--branches', '--format=%ae%n%ce').split() if not FINE.search(a)}
    found |= {f'next author: {a.decode()}' for a in [git('config', 'user.email').strip()] if not FINE.search(a)}
    for path in git('ls-files', '-co', '--exclude-standard', '-z').split(b'\0'):
        file = ROOT / path.decode()
        if path and file.is_file() and file.suffix not in ('.png', '.zip'):
            found |= {f'{path.decode()}: {m.decode()}' for m in EMAIL.findall(file.read_bytes()) if not FINE.search(m)}
    if found:
        sys.exit('Stopped, personal email found:\n' + '\n'.join(sorted(found)))


no_personal_email()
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
