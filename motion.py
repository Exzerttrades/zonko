"""Builds zonko/motion/*.svg from a folder of numbered PNG frames. Usage: python3 motion.py <frames folder>

Each file is one filmstrip that CSS steps through, so a movement plays by itself and the plugin never redraws to animate."""
import base64, io, pathlib, sys
from PIL import Image

W, H = 200, 150
# frame number, milliseconds. A movement plays once and rests on its last frame; waiting loops.
MOVES = {
    'notice': [(1, 83), (2, 83), (3, 125), (4, 167), (5, 125), (6, 83), (7, 333), (8, 500)],
    'count': [(3, 300), (4, 300), (5, 125), (6, 500)],
    'learned': [(1, 167), (2, 83), (3, 83), (4, 83), (5, 167), (6, 458), (7, 458), (8, 500)],
    'alert': [(1, 208), (2, 83), (3, 42), (4, 83), (5, 83), (6, 167), (7, 417), (8, 500)],
    'waiting': [(1, 500), (2, 220), (3, 260), (4, 600), (3, 260), (2, 220), (1, 500), (2, 220), (3, 260), (4, 600),
                (3, 260), (2, 220), (1, 350), (5, 60), (6, 110), (5, 60)],
}

source, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent / 'zonko/motion'
out.mkdir(exist_ok=True)
for name, steps in MOVES.items():
    used = sorted({n for n, _ in steps})
    strip = Image.new('RGBA', (W * len(used), H))
    for i, n in enumerate(used):
        strip.paste(Image.open(source / name / f'{n}.png').convert('RGBA').resize((W, H), Image.LANCZOS), (W * i, 0))
    data = io.BytesIO()
    strip.save(data, 'WEBP', quality=84, method=6)
    at = lambda n: f'transform:translateX({-W * used.index(n)}px)'
    total, t, keys = sum(ms for _, ms in steps), 0, ''
    for n, ms in steps:
        keys += f'{100 * t / total:.2f}%{{{at(n)}}}'
        t += ms
    rest = 1 if name == 'waiting' else steps[-1][0]
    keys += f'100%{{{at(rest)}}}'
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" id="zonko" viewBox="0 0 {W} {H}" width="100%" height="100%"><style>'
           f'@keyframes move{{{keys}}}.strip{{animation:move {total}ms step-end {"infinite" if name == "waiting" else "1 forwards"}}}'
           f'@media (prefers-reduced-motion:reduce){{.strip{{animation:none;{at(rest)}}}}}</style>'
           f'<g class="strip"><image width="{W * len(used)}" height="{H}" href="data:image/webp;base64,{base64.b64encode(data.getvalue()).decode()}"/></g></svg>')
    assert len(svg) < 131072 - 100, name
    (out / f'{name}.svg').write_text(svg)
    print(name, len(svg))
