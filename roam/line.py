"""Builds zonko/motion/line-*.svg: Zonko inside the line of the command that's running. Usage: python3 line.py <folder with the art-* sheets>
The line fills with goo under the words, and he sticks out of its end. rider.js puts in __W__, how wide the goo is, and __X__, where he sits."""
import base64, functools, io, pathlib, sys
from PIL import Image

ART, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent.parent / 'zonko/motion'
CW, CH = 135, 127                     # one picture in the sheets
W, H, SHARP = 58, 55, 1.7             # here, in pixels, and how much finer the picture is than that
HIGH, TOP, DEEP = 84, 52, 26          # the whole drawing, and where the goo starts and how deep it is
MIDDLE, FEET = 24.5, 52.5             # of a picture here
SIT = TOP + DEEP - FEET + 1           # he stands on the bottom of the goo
FOLDER = {'flipr': 'art-2.11', 'stick': 'art-2.11'}
BLUE, ORANGE, GREEN = '#6fd0ef', '#ff8a3c', '#63dca6'

@functools.cache
def picture(name, i):
    sheet = Image.open(ART / FOLDER.get(name, 'art-1.2.1') / f'{name}.webp').convert('RGBA')
    return sheet.crop((i % 10 * CW, i // 10 * CH, i % 10 * CW + CW, i // 10 * CH + CH)).convert('RGBa').resize((round(W * SHARP), round(H * SHARP)), Image.LANCZOS)

def steps(name, frames, ms):
    return [((name, i), ms) for i in frames]

def build(name, first, loop, moves, goo, colour, over=''):
    """first: pictures played once. loop: pictures that go on after. moves: [(ms, x, y, scale x, scale y, opacity)] for him. goo: css for the goo."""
    used = sorted({k for k, _ in first + loop}); columns = 10; rows = -(-len(used) // columns); w, h = round(W * SHARP), round(H * SHARP)
    sheet = Image.new('RGBa', (w * columns, h * rows))
    for i, (move, n) in enumerate(used): sheet.paste(picture(move, n), (i % columns * w, i // columns * h))
    flat = sheet.convert('RGBA')
    for quality in (86, 80, 72, 64, 56, 46, 36):
        data = io.BytesIO(); flat.save(data, 'WEBP', quality=quality, alpha_quality=40, method=6)
        if len(data.getvalue()) * 4 / 3 < 126000: break
    at = lambda k: f'transform:translate({-W * (used.index(k) % columns)}px,{-H * (used.index(k) // columns)}px)'
    def keys(list_):
        total, t, out = sum(d for _, d in list_), 0, ''
        for i, (k, d) in enumerate(list_):
            if i == 0 or list_[i - 1][0] != k: out += f'{100 * t / total:.3f}%{{{at(k)}}}'
            t += d
        return total, out + f'100%{{{at(list_[-1][0])}}}'
    one, a = keys(first)
    css, strip = f'@keyframes a{{{a}}}', f'a {one}ms step-end 1 both'
    if loop: two, b = keys(loop); css += f'@keyframes b{{{b}}}'; strip += f',b {two}ms step-end {one}ms infinite'
    end = moves[-1][0]
    body = ''.join(f'{100 * t / end:.2f}%{{transform:translate({x}px,{y}px) scale({sx},{sy});opacity:{o}}}' for t, x, y, sx, sy, o in moves)
    css += f'@keyframes m{{{body}}}.m{{transform-origin:{MIDDLE}px {FEET}px;animation:m {end}ms linear 1 both}}.s{{animation:{strip}}}{goo}'
    still = (loop or first)[0][0]
    css += f'@media(prefers-reduced-motion:reduce){{*{{animation:none!important}}.s{{{at(still)}}}.d,.r{{opacity:0}}}}'
    drops = ''.join(f'<circle class="d d{i}" r="{r}" fill="#2b313b" stroke="#54889d"/>' for i, r in enumerate((3.6, 2.8, 3.2))) if '.d0' in goo else ''
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" id="line" width="__W__" height="{HIGH}" viewBox="0 0 __W__ {HIGH}"><style>{css}</style>'
           f'<defs><linearGradient id="g"><stop offset="0" stop-color="{colour}" stop-opacity=".10"/><stop offset="1" stop-color="{colour}" stop-opacity=".34"/></linearGradient><clipPath id="c"><rect y="{TOP}" width="__P__" height="{DEEP}" rx="9"/></clipPath></defs>'
           f'<g class="p" style="transform-origin:__W__px {TOP + DEEP / 2}px"><rect x=".75" y="{TOP + .75}" width="__P__" height="{DEEP - 1.5}" rx="9" fill="url(#g)" stroke="{colour}" stroke-opacity=".75" stroke-width="1.5"/>'
           f'<g clip-path="url(#c)"><ellipse class="r" cy="{TOP + DEEP / 2}" rx="46" ry="16" fill="{colour}" opacity=".22"/></g></g>{over}'
           f'<g transform="translate(__X__,{SIT})">{drops}<g class="m"><svg width="{W}" height="{H}" overflow="hidden"><g class="s"><image width="{W * columns}" height="{H * rows}" href="data:image/webp;base64,{base64.b64encode(data.getvalue()).decode()}"/></g></svg></g></g></svg>')
    assert len(svg) < 131072 - 400, (name, len(svg))
    (OUT / f'line-{name}.svg').write_text(svg); print(name, len(used), 'pictures', len(svg), 'characters, quality', quality, f'{one / 1000:.1f} s', 'then loops' if loop else '')

splash = lambda ms: ''.join(f'@keyframes d{i}{{0%{{transform:translate(24px,40px);opacity:0}}1%{{opacity:1}}45%{{transform:translate({24 + x * .55}px,{y}px)}}90%{{opacity:1}}100%{{transform:translate({24 + x}px,46px);opacity:0}}}}.d{i}{{opacity:0;animation:d{i} 460ms cubic-bezier(.3,.6,.6,.9) {ms}ms 1 both}}' for i, (x, y) in enumerate([(-46, 6), (-24, -4), (22, 8)]))
reading = f'@keyframes r{{0%{{transform:translateX(-50px)}}100%{{transform:translateX(__R__px)}}}}.r{{animation:r 1500ms ease-in-out 700ms infinite both}}'
glow = '@keyframes w{50%{opacity:.72}}'

# He drops in head over heels, it splashes, and the goo runs out under the words. Then he reads.
fall = 300
build('in', steps('flipr', range(8, 48, 5), fall / 8) + steps('land', range(4, 24, 2), 42) + steps('workin', range(0, 20, 2), 50), steps('work', range(0, 90, 2), 66),
      [(0, 14, -50, .8, .8, 0), (40, 12, -49, .85, .85, 1), (110, 8, -40, .95, .95, 1), (200, 3, -21, 1, 1, 1), (fall, 0, 0, .94, 1.08, 1), (fall + 60, 0, 1, 1.24, .74, 1), (fall + 170, 0, 0, .92, 1.12, 1), (fall + 280, 0, 0, 1.05, .95, 1), (fall + 380, 0, 0, 1, 1, 1)],
      f'@keyframes p{{0%{{transform:scale(0,.4)}}55%{{transform:scale(1.012,1.16)}}78%{{transform:scale(.996,.95)}}100%{{transform:none}}}}.p{{animation:p 420ms cubic-bezier(.2,.7,.3,1) {fall}ms 1 both,w 1700ms ease-in-out 900ms infinite}}{glow}' + reading + splash(fall), BLUE)

# It went well: thumbs up, then he springs out and the goo runs off.
out = 2100
leap = [(out, 0, 0, 1, 1, 1), (out + 110, 0, 1, 1.2, .76, 1), (out + 190, 1, -8, .88, 1.16, 1), (out + 300, 7, -34, 1, 1, 1), (out + 380, 12, -48, .9, .9, .6), (out + 430, 14, -54, .8, .8, 0)]
drain = lambda ms: f'@keyframes p{{0%{{transform:none;opacity:1}}30%{{transform:scale(1,1.14)}}100%{{transform:scale(0,.5);opacity:.5}}}}.p{{animation:p 330ms ease-in {ms}ms 1 both}}.r{{opacity:0}}'
build('ok', steps('done', range(6, 64, 2), 60) + steps('done', range(64, 74, 2), 50) + steps('crouch', [8], 110) + steps('flipr', range(0, 24, 4), 45), [], [(0, 0, 0, 1, 1, 1), *leap], drain(out + 90) + splash(out + 150), GREEN)

# It didn't, or the person said no: out he goes, without the thumb.
build('out', steps('breathe', [0], 240) + steps('crouch', [2, 5, 8], 50) + steps('flipr', range(0, 24, 4), 45), [], [(0, 0, 0, 1, 1, 1), *[(t - out + 280, *m) for t, *m in leap]], drain(370) + splash(430), BLUE)

# He stopped it. Up go the spikes, and he stays right there until it's answered.
build('stop', steps('spike', range(6, 72, 2), 62) + steps('askin', range(0, 30, 3), 90), steps('ask', range(0, 120, 3), 100), [(0, 0, 0, 1, 1, 1), (80, 0, 1, 1.15, .82, 1), (200, 0, 0, .95, 1.08, 1), (320, 0, 0, 1, 1, 1)],
      f'.p{{animation:w 1400ms ease-in-out infinite}}{glow}.r{{opacity:0}}', ORANGE)
