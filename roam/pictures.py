"""Turns the drawn sheets into the small colour-by-number pictures the roaming Zonko is painted from.
Usage: python3 pictures.py <folder with the art-* sheets> > pictures.js

The desktop app lets a mod float only plain coloured boxes over the conversation, so every picture is reduced to a few colours,
and each one is written as what changed since the one before. A picture that hardly differs is left out and the last one holds."""
import sys, json, pathlib, numpy as np
from PIL import Image

ART = pathlib.Path(sys.argv[1])
CW, CH, W, H = 135, 127, 56, 53      # a picture in the sheets, and here
COLOURS = 22
STAY, EYE = 24, np.array([1, 1.2, .8])
# name: (folder, pictures in the sheet, take every nth, how different one must be to be kept)
MOVES = {
    'breathe': ('art-1.2.1', 90, 2, 26), 'left': ('art-2.11', 90, 2, 22), 'right': ('art-2.11', 90, 2, 22), 'mull': ('art-2.11', 90, 2, 22),
    'stretch': ('art-2.11', 105, 2, 22), 'done': ('art-1.2.1', 90, 2, 22), 'poke': ('art-1.2.1', 45, 2, 18), 'spike': ('art-1.2.1', 90, 2, 24),
    'work': ('art-1.2.1', 90, 2, 24), 'doze': ('art-1.2.1', 66, 3, 24), 'sleep': ('art-1.2.1', 120, 4, 24), 'wake': ('art-1.2.1', 54, 2, 24),
    'peek': ('art-2.1', 96, 2, 24), 'melt': ('art-2.1', 138, 3, 24), 'gum': ('art-2.1', 138, 3, 24), 'puddle': ('art-2.1', 138, 3, 24),
    'air': ('art-2.11/airr', 30, 3, 14), 'whee': ('art-2.11', 30, 3, 14), 'flip': ('art-2.11/flipr', 48, 1, 0),
    'land': ('art-2.11', 36, 2, 14), 'stick': ('art-2.11', 60, 2, 18), 'wobble': ('art-2.11', 78, 2, 18), 'splat': ('art-2.11', 66, 2, 18), 'dizzy': ('art-2.11', 96, 2, 20),
    'step': ('art-2.11/stepr', 24, 2, 12),
}
FIRST = 40                           # characters for colours and run lengths start here
ch = lambda n: chr(n + FIRST + (n + FIRST >= 92))       # never a backslash

def pictures(name):
    folder, count, nth, _ = MOVES[name]
    folder, file = folder.split('/') if '/' in folder else (folder, name)
    sheet = Image.open(ART / folder / f'{file}.webp').convert('RGBA')
    for i in range(0, count, nth):
        cell = sheet.crop((i % 10 * CW, i // 10 * CH, i % 10 * CW + CW, i // 10 * CH + CH)).convert('RGBa').resize((W, H), Image.LANCZOS).convert('RGBA')
        yield i, cell

everything = {name: list(pictures(name)) for name in MOVES}
# one set of colours for all of them. The black of his body is most of him, so it's thinned out before the colours are chosen
seen = []
for name, list_ in everything.items():
    for i, cell in list_[::3]:
        a = np.array(cell).reshape(-1, 4); a = a[a[:, 3] > 110][:, :3].astype(float)
        light = a.max(1); keep = (light > 60) | (np.random.default_rng(1).random(len(a)) < .12); seen.append(a[keep])
seen = np.concatenate(seen)
# spikes' orange eyes and the teal and purple edges are rare, so they get their own say
rich = seen[(seen.max(1) - seen.min(1)) > 70]; seen = np.concatenate([seen] + [rich] * max(1, int(.25 * len(seen) / max(1, len(rich)))))
rng = np.random.default_rng(4); mid = seen[rng.choice(len(seen), COLOURS, replace=False)]
sample = seen[rng.choice(len(seen), min(60000, len(seen)), replace=False)]
for _ in range(25):
    near = ((sample[:, None] - mid[None]) ** 2).sum(2).argmin(1)
    mid = np.array([sample[near == k].mean(0) if (near == k).any() else mid[k] for k in range(COLOURS)])
mid = mid[mid.sum(1).argsort()]; mid[0] = (18, 22, 29)
out, total = {}, 0
for name, list_ in everything.items():
    last, runs, shown = np.full(W * H, 0), [], None
    for i, cell in list_:
        a = np.array(cell).astype(float).reshape(-1, 4)
        ids = ((a[:, None, :3] - mid[None]) ** 2).sum(2).argmin(1) + 1; ids[a[:, 3] <= 110] = 0
        # a colour that's still close enough stays: from the last picture, or from the dot to the left. Fewer boxes, and nothing flickers
        far = lambda which: np.sqrt((((a[:, :3] - mid[np.maximum(which, 1) - 1]) * EYE) ** 2).sum(1))
        keep = (last > 0) & (ids > 0) & (far(last) < STAY); ids = np.where(keep, last, ids)
        for p in range(1, W * H):
            left = ids[p - 1]
            if p % W and left and ids[p] and ids[p] != left and np.sqrt((((a[p, :3] - mid[left - 1]) * EYE) ** 2).sum()) < STAY * .8: ids[p] = left
        if shown is not None and MOVES[name][3] and i != list_[-1][0]:
            if np.abs(np.where(a[:, 3:] > 110, a[:, :3], 128) - shown).max(1).__gt__(48).sum() < MOVES[name][3]: continue
        shown = np.where(a[:, 3:] > 110, a[:, :3], 128)
        same = ids == last; s, p = '', 0
        while p < W * H:                 # pairs: a colour (or 'same as before') and how many
            q = p
            if same[p]:
                while q < W * H and same[q]: q += 1
                n = q - p
                if q == W * H: break
                while n: k = min(n, 80); s += ch(COLOURS + 1) + ch(k); n -= k
            else:
                while q < W * H and ids[q] == ids[p] and q - p < 80: q += 1
                s += ch(ids[p]) + ch(q - p)
            p = q
        runs.append([i, s]); last = ids
    out[name] = {'n': MOVES[name][1], 'at': [i for i, _ in runs], 'px': [s for _, s in runs]}
    size = sum(len(s) for _, s in runs); total += size
    print(name, len(runs), size, file=sys.stderr)
print('total', total, file=sys.stderr)
print('const W = %d, H = %d, FIRST = %d, SAME = %d' % (W, H, FIRST, COLOURS + 1))
print('const COLOURS = ' + json.dumps([''] + ['#%02x%02x%02x' % tuple(int(round(v)) for v in c) for c in mid]))
print('const MOVES = ' + json.dumps(out, separators=(',', ':')))
