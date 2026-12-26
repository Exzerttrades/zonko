"""Adds moves to pictures.js in the colours it already has, so nothing that's there changes.
Usage: python3 more.py <folder with the art-* sheets>"""
import json, pathlib, re, sys, numpy as np
from PIL import Image

ART, HERE = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent / 'pictures.js'
MORE = {'rubber': ('art-2.1', 138, 3, 24), 'nod': ('art-1.2.1', 180, 4, 26), 'workin': ('art-1.2.1', 18, 2, 14)}      # as in pictures.py
CW, CH, STAY, EYE = 135, 127, 24, np.array([1, 1.2, .8])
text = HERE.read_text()
W, H, FIRST, SAME = map(int, re.search(r'W = (\d+), H = (\d+), FIRST = (\d+), SAME = (\d+)', text).groups())
mid = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in json.loads(re.search(r'COLOURS = (\[.*?\])', text)[1])[1:]], float)
moves = json.loads(re.search(r'MOVES = (\{.*\})', text)[1])
ch = lambda n: chr(n + FIRST + (n + FIRST >= 92))
for name, (folder, count, nth, much) in MORE.items():
    sheet, last, runs, shown = Image.open(ART / folder / f'{name}.webp').convert('RGBA'), np.zeros(W * H, int), [], None
    for i in range(0, count, nth):
        a = np.array(sheet.crop((i % 10 * CW, i // 10 * CH, i % 10 * CW + CW, i // 10 * CH + CH)).convert('RGBa').resize((W, H), Image.LANCZOS).convert('RGBA')).astype(float).reshape(-1, 4)
        ids = ((a[:, None, :3] - mid[None]) ** 2).sum(2).argmin(1) + 1; ids[a[:, 3] <= 110] = 0
        far = np.sqrt((((a[:, :3] - mid[np.maximum(last, 1) - 1]) * EYE) ** 2).sum(1)); ids = np.where((last > 0) & (ids > 0) & (far < STAY), last, ids)
        for p in range(1, W * H):
            left = ids[p - 1]
            if p % W and left and ids[p] and ids[p] != left and np.sqrt((((a[p, :3] - mid[left - 1]) * EYE) ** 2).sum()) < STAY * .8: ids[p] = left
        now = np.where(a[:, 3:] > 110, a[:, :3], 128)
        if shown is not None and i + nth < count and (np.abs(now - shown).max(1) > 48).sum() < much: continue
        shown, same, s, p = now, ids == last, '', 0
        while p < W * H:
            q = p
            if same[p]:
                while q < W * H and same[q]: q += 1
                if q == W * H: break
                n = q - p
                while n: k = min(n, 80); s += ch(SAME) + ch(k); n -= k
            else:
                while q < W * H and ids[q] == ids[p] and q - p < 80: q += 1
                s += ch(ids[p]) + ch(q - p)
            p = q
        runs.append([i, s]); last = ids
    moves[name] = {'n': count, 'at': [i for i, _ in runs], 'px': [s for _, s in runs]}
    print(name, len(runs), sum(len(s) for _, s in runs))
HERE.write_text(re.sub(r'MOVES = \{.*\}', lambda _: 'MOVES = ' + json.dumps(moves, separators=(',', ':')), text))
