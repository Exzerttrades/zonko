"""Builds zonko/motion/*.svg from the rendered pictures. Usage: python3 motion.py <pictures folder> <keep.json>

Each file is one WebP sheet that CSS steps through, so a movement plays by itself and the plugin never redraws to animate.
keep.json lists, for every move, its length and which of its 30 pictures a second were kept; a kept picture holds until the next."""
import base64, io, json, pathlib, sys
from PIL import Image

FPS = 30
CROP = (46, 70, 379, 320)  # 4:3 cut out of the 440x360 render, wide enough for his arm; his feet rest near the bottom
FLOOR = 316
COLUMNS = 8
REST = 'scale(1,1)'
source, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent / 'zonko/motion'
KEEP = json.loads(pathlib.Path(sys.argv[2]).read_text())


def picture(name, size):
    """One rendered picture, cut and scaled. A stretch taller than the cut is pressed down to fit, feet in place."""
    image = Image.open(source / f'{name}.png').convert('RGBA').convert('RGBa')
    top = image.getchannel('a').point(lambda a: 255 * (a > 20)).getbbox()[1]
    if top < CROP[1] + 3:
        height = round((FLOOR - CROP[1] - 3) / (FLOOR - top) * image.height)
        pressed = Image.new('RGBa', image.size)
        pressed.paste(image.resize((image.width, height), Image.LANCZOS), (0, round(FLOOR - FLOOR * height / image.height)))
        image = pressed
    return image.crop(CROP).resize(size, Image.LANCZOS)


ms = lambda frames: frames * 1000 / FPS


def once(name):
    """Every kept picture for as long as it lasted. The last one stays."""
    kept, total = KEEP[name]['kept'], KEEP[name]['frames']
    return [(f'{name}-{a:03d}', ms(b - a)) for a, b in zip(kept, kept[1:] + [total])]


def waiting():
    """The idle loop: breathing and blinks, with a glance, a hop, a stretch or a nod in between.

    Returns the picture for each moment, and the body's own squash, which runs smoothly underneath."""
    steps, body, t = [], [(0, REST)], 0
    rest = 'breathe-000'
    blink = [(f'breathe-{n:03d}', 33) for n in KEEP['breathe']['kept'][1:]]

    def quiet(breaths):
        nonlocal t
        for n in range(breaths):
            used = sum(d for _, d in blink)
            steps.extend([(rest, 1700), *blink, (rest, 1500 - used)] if n % 2 == 0 else [(rest, 3200)])
            body.extend([(t + 1500, 'scale(1.025,.965)'), (t + 3200, REST)])
            t += 3200

    def add(pictures):
        nonlocal t
        steps.extend(pictures)
        t += sum(d for _, d in pictures)
        body.append((t, REST))

    def glance(side, hold):
        away = [(f'{side}-{a:03d}', ms(b - a)) for a, b in zip(KEEP[side]['kept'], KEEP[side]['kept'][1:])]
        add(away + [(f"{side}-{KEEP[side]['kept'][-1]:03d}", hold)] + away[::-1])

    def hop():
        nonlocal t
        steps.append((rest, 1300))
        for at, move in [(330, 'scale(1.09,.86)'), (620, 'translateY(-13px) scale(.95,1.07)'), (930, 'scale(1.1,.86)'), (1130, 'scale(.97,1.04)'), (1300, REST)]:
            body.append((t + at, move))
        t += 1300

    quiet(1); glance('left', 1100); quiet(2); hop(); quiet(1); glance('right', 1300); quiet(2)
    add(once('stretch')); quiet(2); glance('left', 800); glance('right', 900); quiet(1); hop(); quiet(2); add(once('nod')); quiet(1)
    return steps, body, t


out.mkdir(parents=True, exist_ok=True)
idle_steps, idle_body, idle_length = waiting()
for name in ['notice', 'count', 'learned', 'alert', 'waiting']:
    idle = name == 'waiting'
    steps = idle_steps if idle else once(name)
    used = sorted({n for n, _ in steps})
    rows = -(-len(used) // COLUMNS)
    # the biggest size and best quality that fit the size limit for one SVG
    for W, H, quality in [(200, 150, 84), (200, 150, 78), (180, 135, 80), (180, 135, 74), (160, 120, 80), (160, 120, 75), (160, 120, 70), (160, 120, 64)]:
        sheet = Image.new('RGBa', (W * COLUMNS, H * rows))
        for i, n in enumerate(used):
            sheet.paste(picture(n, (W, H)), (i % COLUMNS * W, i // COLUMNS * H))
        data = io.BytesIO()
        # the faint outer edge has noisy colours that cost a lot of space, so it gets his own dark one
        flat = sheet.convert('RGBA')
        alpha = flat.getchannel('A').point(lambda a: 0 if a < 6 else a)
        colours = Image.new('RGB', flat.size, '#14181f')
        colours.paste(flat.convert('RGB'), (0, 0), alpha.point(lambda a: 255 * (a > 70)))
        flat = Image.merge('RGBA', (*colours.split(), alpha))
        flat.save(data, 'WEBP', quality=quality, alpha_quality=60, method=6)
        if len(data.getvalue()) * 4 / 3 < 131072 - 11000:
            break
    at = lambda n: f'transform:translate({-W * (used.index(n) % COLUMNS)}px,{-H * (used.index(n) // COLUMNS)}px)'
    total, t, keys = sum(d for _, d in steps), 0, ''
    for i, (n, d) in enumerate(steps):
        if i == 0 or steps[i - 1][0] != n:
            keys += f'{100 * t / total:.3f}%{{{at(n)}}}'
        t += d
    rest = 'breathe-000' if idle else steps[-1][0]
    keys += f'100%{{{at(rest)}}}'
    body = ''.join(f'{100 * when / total:.3f}%{{transform:{move}}}' for when, move in idle_body) if idle else ''
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" id="zonko" viewBox="0 0 {W} {H}" width="100%" height="100%"><style>'
           f'@keyframes move{{{keys}}}.strip{{animation:move {total:.0f}ms step-end {"infinite" if idle else "1 forwards"}}}'
           + (f'@keyframes body{{{body}}}.body{{transform-origin:{W * .435:.0f}px {H * .984:.0f}px;animation:body {total:.0f}ms ease-in-out infinite}}' if idle else '')
           + f'@media (prefers-reduced-motion:reduce){{.strip{{animation:none;{at(rest)}}}.body{{animation:none}}}}</style>'
           f'<g class="body"><g class="strip"><image width="{W * COLUMNS}" height="{H * rows}" href="data:image/webp;base64,{base64.b64encode(data.getvalue()).decode()}"/></g></g></svg>')
    assert len(svg) < 131072 - 100, (name, len(svg))
    (out / f'{name}.svg').write_text(svg)
    print(name, len(used), 'pictures', len(svg), f'characters, {W}x{H} at quality {quality},', f'{total / 1000:.1f}s')
assert abs(idle_length - sum(d for _, d in idle_steps)) < 1
