"""Builds the row's waiting.svg and trick.svg from the redrawn sheets, for VS Code, where he can't leave the row.
Usage: python3 row.py <folder with the art-* sheets>. The other movements still come from motion.py."""
import base64, functools, io, pathlib, sys
from PIL import Image, ImageChops, ImageStat

ART, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent.parent / 'zonko/motion'
CW, CH, W, H, TOP = 135, 127, 136, 102, 24      # a picture in the sheets, one here, and how much is cut off the top
FEET, MIDDLE, COLUMNS = 98, 57, 8
FOLDER = {'breathe': 'art-1.2.1', 'nod': 'art-1.2.1', 'flip': 'art-2.11'}
REST = 'scale(1,1)'

@functools.cache
def picture(name, i):
    file = 'flipr' if name == 'flip' else name
    sheet = Image.open(ART / FOLDER.get(name, 'art-2.11') / f'{file}.webp').convert('RGBA')
    cell = sheet.crop((i % 10 * CW, i // 10 * CH, i % 10 * CW + CW, i // 10 * CH + CH)).convert('RGBa')
    high, feet = cell.getchannel('a').point(lambda a: 255 * (a > 20)).getbbox()[1], FEET + TOP
    if high < TOP + 2:                    # taller than the row: pressed down to fit, feet in place
        k = (feet - TOP - 2) / (feet - high); pressed = Image.new('RGBa', cell.size)
        pressed.paste(cell.resize((CW, round(CH * k)), Image.LANCZOS), (0, round(feet - feet * k))); cell = pressed
    out = Image.new('RGBa', (W, H))
    out.paste(cell, (0, -TOP))
    return out

class Reel:
    def __init__(self): self.steps, self.body, self.t = [], [(0, REST)], 0
    def show(self, name, i, d): self.steps.append(((name, i), d)); self.t += d
    def play(self, name, n, every=2, still=2):
        held = None
        for i in range(0, n, every):      # one that hardly differs from the last is left out, and the last one holds
            if held is None or sum(ImageStat.Stat(ImageChops.difference(picture(name, held), picture(name, i))).mean) > still: held = i
            self.show(name, held, min(every, n - i) * 1000 / 30)
        self.body.append((self.t, REST))
    def quiet(self, breaths):
        for k in range(breaths):
            start = self.t
            if k % 2 == 0:
                self.show('breathe', 0, 1500)
                for i in (44, 45, 46, 47, 48, 50): self.show('breathe', i, 33)
                self.show('breathe', 0, 1700 - 198)
            else: self.show('breathe', 0, 3200)
            self.body += [(start + 1500, 'scale(1.025,.965)'), (start + 3200, REST)]

def waiting():
    r = Reel(); r.quiet(2); r.play('left', 90, 3, 9); r.quiet(2); r.play('mull', 90, 3, 9); r.quiet(2); r.play('right', 90, 3, 9); r.quiet(2); r.play('stretch', 105, 3, 9); r.quiet(3)
    return r

def trick():
    """Down, up and over twice, and a landing with his arms up."""
    r = Reel(); r.show('breathe', 0, 240)
    r.body += [(110, 'scale(1.1,.82)'), (200, 'scale(1.12,.8)'), (240, 'translateY(-2px) scale(.92,1.08)')]
    air, frames = 1050, [*range(0, 36), *range(12, 48)]
    for i in frames[::2]: r.show('flip', i, air / len(frames[::2]))
    for k in range(1, 11):
        u = k / 10; r.body.append((240 + air * u, f'translateY({-26 * 4 * u * (1 - u):.1f}px) scale({1 - .3 * min(1, 4 * u * (1 - u)):.3f})'))
    r.play('stick', 60, 2)
    r.show('breathe', 0, 400); r.body.append((r.t, REST))
    return r

def write(name, r, loops, small=1):
    w, h = round(W * small), round(H * small)
    used = sorted({k for k, _ in r.steps}); rows = -(-len(used) // COLUMNS)
    sheet = Image.new('RGBa', (w * COLUMNS, h * rows))
    for i, (move, n) in enumerate(used): sheet.paste(picture(move, n).resize((w, h), Image.LANCZOS), (i % COLUMNS * w, i // COLUMNS * h))
    flat = sheet.convert('RGBA'); alpha = flat.getchannel('A').point(lambda a: 0 if a < 6 else a)
    colours = Image.new('RGB', flat.size, '#14181f'); colours.paste(flat.convert('RGB'), (0, 0), alpha.point(lambda a: 255 * (a > 70)))
    flat = Image.merge('RGBA', (*colours.split(), alpha))
    for quality in (88, 82, 76, 70, 62, 54, 46):
        data = io.BytesIO(); flat.save(data, 'WEBP', quality=quality, alpha_quality=25, method=6)
        if len(data.getvalue()) * 4 / 3 < 131072 - 14000: break
    at = lambda k: f'transform:translate({-W * (used.index(k) % COLUMNS)}px,{-H * (used.index(k) // COLUMNS)}px)'
    keys, t = '', 0
    for i, (k, d) in enumerate(r.steps):
        if i == 0 or r.steps[i - 1][0] != k: keys += f'{100 * t / r.t:.3f}%{{{at(k)}}}'
        t += d
    rest = ('breathe', 0); keys += f'100%{{{at(rest)}}}'
    body = ''.join(f'{100 * when / r.t:.3f}%{{transform:{move}}}' for when, move in r.body)
    play = 'infinite' if loops else '1 forwards'
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" id="zonko" viewBox="0 0 {W} {H}" width="100%" height="100%"><style>'
           f'@keyframes move{{{keys}}}.strip{{animation:move {r.t:.0f}ms step-end {play}}}'
           f'@keyframes body{{{body}}}.body{{transform-origin:{MIDDLE}px {FEET}px;animation:body {r.t:.0f}ms {"ease-in-out" if loops else "linear"} {play}}}'
           f'@media (prefers-reduced-motion:reduce){{.strip{{animation:none;{at(rest)}}}.body{{animation:none}}}}</style>'
           f'<g class="body"><svg width="{W}" height="{H}" overflow="hidden"><g class="strip"><image width="{W * COLUMNS}" height="{H * rows}" href="data:image/webp;base64,{base64.b64encode(data.getvalue()).decode()}"/></g></svg></g></svg>')
    assert len(svg) < 131072 - 100, (name, len(svg))
    (OUT / f'{name}.svg').write_text(svg); print(name, len(used), 'pictures', len(svg), 'characters, quality', quality, f'{r.t / 1000:.1f}s')

write('waiting', waiting(), True, .8); write('trick', trick(), False)
