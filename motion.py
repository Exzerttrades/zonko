"""Builds zonko/motion/*.svg from a folder of numbered PNG frames. Usage: python3 motion.py <frames folder>

Each file is one filmstrip that CSS steps through, so a movement plays by itself and the plugin never redraws to animate."""
import base64, io, json, pathlib, sys
from PIL import Image

W, H = 200, 150
# frame number, milliseconds. A movement plays once and rests on its last frame; waiting loops.
MOVES = {
    'notice': [(1, 83), (2, 83), (3, 125), (4, 167), (5, 125), (6, 83), (7, 333), (8, 500)],
    'count': [(3, 300), (4, 300), (5, 125), (6, 500)],
    'learned': [(1, 167), (2, 83), (3, 83), (4, 83), (5, 167), (6, 458), (7, 458), (8, 500)],
    'alert': [(1, 208), (2, 83), (3, 42), (4, 83), (5, 83), (6, 167), (7, 417), (8, 500)],
}

REST = 'scale(1,1)'


def waiting(acts):
    """The idle loop: quiet breathing and blinks, with a glance, a hop, a stretch or a nod in between.

    Returns the picture for each moment, and the body's own squash and lean, which runs smoothly underneath."""
    steps, body, t = [], [(0, REST)], 0

    def quiet(breaths):
        nonlocal t
        for n in range(breaths):
            steps.extend([('waiting/1', 1700), ('waiting/5', 60), ('waiting/6', 110), ('waiting/5', 60), ('waiting/1', 1270)]
                         if n % 2 == 0 else [('waiting/1', 3200)])
            body.extend([(t + 1500, 'scale(1.03,.955)'), (t + 3200, REST)])
            t += 3200

    def act(name, lean=0):
        nonlocal t
        pictures = [(f'idle/{n}', ms) for n, ms in acts[name]]
        length = sum(ms for _, ms in pictures)
        steps.extend(pictures)
        if lean:
            body.extend([(t + 260, f'rotate({lean}deg)'), (t + length - 200, f'rotate({lean}deg)')])
        body.append((t + length, REST))
        t += length

    def hop():
        nonlocal t
        steps.append(('waiting/1', 1300))
        for at, move in [(330, 'scale(1.09,.86)'), (620, 'translateY(-15px) scale(.95,1.07)'), (930, 'scale(1.1,.86)'), (1130, 'scale(.97,1.04)'), (1300, REST)]:
            body.append((t + at, move))
        t += 1300

    quiet(1); act('look-left', -5); quiet(2); hop(); quiet(1); act('look-right', 5); quiet(2)
    act('stretch'); quiet(2); act('look-left', -5); act('look-right', 5); quiet(1); hop(); quiet(2); act('nod-off')
    return steps, body, t


source, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent / 'zonko/motion'
out.mkdir(exist_ok=True)
idle_steps, idle_body, idle_length = waiting(json.loads((source / 'hold-ms.json').read_text())['idle'])
moves = {name: [(f'{name}/{n}', ms) for n, ms in steps] for name, steps in MOVES.items()} | {'waiting': idle_steps}
for name, steps in moves.items():
    idle = name == 'waiting'
    used = sorted({n for n, _ in steps})
    strip = Image.new('RGBA', (W * len(used), H))
    for i, n in enumerate(used):
        strip.paste(Image.open(source / f'{n}.png').convert('RGBA').resize((W, H), Image.LANCZOS), (W * i, 0))
    data = io.BytesIO()
    strip.save(data, 'WEBP', quality=84, method=6)
    at = lambda n: f'transform:translateX({-W * used.index(n)}px)'
    total, t, keys = sum(ms for _, ms in steps), 0, ''
    for n, ms in steps:
        keys += f'{100 * t / total:.3f}%{{{at(n)}}}'
        t += ms
    rest = 'waiting/1' if idle else steps[-1][0]
    keys += f'100%{{{at(rest)}}}'
    body = ''.join(f'{100 * ms / total:.3f}%{{transform:{move}}}' for ms, move in idle_body) if idle else ''
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" id="zonko" viewBox="0 0 {W} {H}" width="100%" height="100%"><style>'
           f'@keyframes move{{{keys}}}.strip{{animation:move {total}ms step-end {"infinite" if idle else "1 forwards"}}}'
           + (f'@keyframes body{{{body}}}.body{{transform-origin:100px 146px;animation:body {total}ms ease-in-out infinite}}' if idle else '')
           + f'@media (prefers-reduced-motion:reduce){{.strip{{animation:none;{at(rest)}}}.body{{animation:none}}}}</style>'
           f'<g class="body"><g class="strip"><image width="{W * len(used)}" height="{H}" href="data:image/webp;base64,{base64.b64encode(data.getvalue()).decode()}"/></g></g></svg>')
    assert len(svg) < 131072 - 100, name
    (out / f'{name}.svg').write_text(svg)
    print(name, len(svg), f'{total / 1000}s')
assert idle_length == sum(ms for _, ms in idle_steps)
