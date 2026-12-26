// ---- goo ----
// The goo the Chrome Zonko is made of, for a place that only has flat boxes. His outline is worked out as a smooth shape, and every
// box that lies on the edge of it is let through by as much as the shape covers it. That's what makes a curve look like one.
// Everything is in dots.
const INK = '#07090d'
const EDGE = ['', 'rgba(7,9,13,.2)', 'rgba(7,9,13,.4)', 'rgba(7,9,13,.6)', 'rgba(7,9,13,.8)']
const THIN = ['', 'rgba(7,9,13,.33)', 'rgba(7,9,13,.67)']
const SHEEN = ['', '#0f151b', '#1a262f', '#2b3f4b', '#4d6673', '#9ab0bb']      // light along the top, faint to bright
const RIM = '#4a6a78'
const COOL = '#2b5f6e', WARM = '#41377a', FOOT = '#1a1a2b'                                      // a breath of teal on his left, of violet on his right
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }

// How far a point is from the edge of him: below zero is inside. body: x y r. drops: x y r, l half the extra length, w and bend for the
// strand that ties it to the body. box: x y from its middle, w h r.
function gooShape({ body, drops, box, wob = 0, time = 0 }) {
  const list = drops.map((d) => ({ ...d, ex: d.x - body.x, ey: d.y - body.y })).map((d) => ({ ...d, ll: d.ex * d.ex + d.ey * d.ey + .01, len: Math.hypot(d.ex, d.ey) || 1 }))
  // This runs for every dot along his edge, so it skips a drop that's too far off to melt into him, and takes plain square roots:
  // Math.hypot is many times slower.
  return (x, y) => {
    const bx = x - body.x, by = y - body.y
    let d = body.r > .2 ? Math.sqrt(bx * bx + by * by) - body.r : 1e3
    for (const q of list) {
      if (q.r > .2) {
        let v = x - q.x; const u = y - q.y, near = d + 9 + q.r
        v -= clamp(v, -(q.l || 0), q.l || 0)
        if (Math.abs(v) < near && Math.abs(u) < near) d = melt(d, Math.sqrt(v * v + u * u) - q.r, 9)
      }
      if (q.w > .05) {
        const h = clamp((bx * q.ex + by * q.ey) / q.ll, 0, 1), b = (q.bend || 0) * Math.sin(h * 3.1416), c = Math.abs(h * 2 - 1)
        const v = bx + q.ey / q.len * b - q.ex * h, u = by - q.ex / q.len * b - q.ey * h
        d = melt(d, Math.sqrt(v * v + u * u) - q.w * (1 + 1.6 * c ** 4), 5)
      }
    }
    if (box) {
      const vx = x - box.x, vy = y - box.y, r = Math.min(box.r, box.w / 2, box.h / 2), ux = Math.abs(vx) - box.w / 2 + r, uy = Math.abs(vy) - box.h / 2 + r, ox = Math.max(ux, 0), oy = Math.max(uy, 0)
      let b = Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(ux, uy), 0) - r
      if (wob) b += wob * Math.sin(vx * .045 + time * 17) * Math.cos(vy * .05 - time * 13)
      d = melt(d, b, 14)
    }
    return d
  }
}

// The shape in boxes: [x, y, w, h, colour]. Dots of one colour beside each other are one box, and so are rows that are the same.
// quick: while he moves, where nobody can tell five shades of light from two. The app takes about as long as there are boxes, so fewer
// of them is what makes him smooth. lit: in the open, where black on a dark
// chat gets lost, a thin cool light runs all the way round him.
function gooBoxes(goo, high, most = 660, step = 1) {
  const f = gooShape(goo), { body, drops, box } = goo, out = []
  const all = [[body.x, body.y, body.r, 0], ...drops.map((d) => [d.x, d.y, Math.max(d.r, 0), d.l || 0]), ...(box ? [[box.x, box.y, box.h / 2, box.w / 2]] : [])].filter((a) => a[2] > .2)
  if (!all.length) return out
  const bend = Math.max(0, ...drops.map((d) => (d.w ? Math.abs(d.bend || 0) : 0))), pad = 5 + bend + (goo.wob || 0)
  const l = Math.floor(Math.min(...all.map(([x, , r, w]) => x - r - w)) - pad), r = Math.ceil(Math.max(...all.map(([x, , r, w]) => x + r + w)) + pad)
  const t = Math.max(0, Math.floor(Math.min(...all.map(([, y, r]) => y - r)) - pad)), b = Math.min(Math.ceil(high), Math.ceil(Math.max(...all.map(([, y, r]) => y + r)) + pad))
  const tone = (x, y, d) => {
    const arm = !box && Math.hypot(x - body.x, y - body.y) > body.r + 3       // plain: they're too thin for more
    if (d > -.5) return (arm || goo.quick ? THIN[Math.round((.5 - d) * 3)] : EDGE[Math.round((.5 - d) * 5)]) ?? INK
    if (d < -5.5 || arm) return INK
    const gx = f(x + .6, y) - f(x - .6, y), gy = f(x, y + .6) - f(x, y - .6), g = Math.sqrt(gx * gx + gy * gy) || 1, up = -gy / g, side = gx / g, deep = -d
    // A thin light just inside the top edge, brightest where he bulges, and nothing much anywhere else.
    if (up > .25) { const k = clamp((1 - Math.abs(deep - 1.7) / 1.9) * (up * 3.1 + (Math.abs(side) > .06 ? .8 : 0)), 0, 5); return SHEEN[goo.quick ? (k > 1.1 ? 3 : 0) : Math.round(k)] || INK }
    if (goo.lit && deep < 1.5) return RIM
    return deep < 1.7 ? (Math.abs(side) > .62 ? (side < 0 ? COOL : WARM) : FOOT) : INK
  }
  // Something solid underneath, or a screen that isn't at 100% shows a line where two boxes meet.
  const under = (x, y, w, h) => { if (w > 1 && h > 1 && y < b) out.push([Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.min(Math.round(h), b - Math.round(y - h / 2)), INK]) }
  for (const [x, y, q, w] of all.map(([x, y, q, w], i) => [x, y, q, box && i === all.length - 1 ? Math.max(0, w - q) : w])) for (const u of [.92, .6, .3]) under(x, y, 2 * (w + u * q) - 3, 2 * Math.sqrt(1 - u * u) * q - 3)
  // Where nothing bulges, the goo along a line is the same all the way: one look is enough.
  const busy = box && !goo.wob ? [[body.x, body.r], ...drops.map((d) => [d.x, d.r + (d.l || 0)]), [box.x - box.w / 2, box.r], [box.x + box.w / 2, box.r]].map(([x, q]) => [x - q - 18, x + q + 18]) : null
  const tied = drops.some((d) => d.w), calm = (x) => { if (!busy || tied || x < box.x - box.w / 2 || x > box.x + box.w / 2) return 0; let to = r; for (const [a, z] of busy) { if (x >= a && x <= z) return 0; if (a > x) to = Math.min(to, a) } return Math.floor(to - x) }
  let open = new Map()
  for (let y = t; y < b; y += step) {
    const row = new Map(); let from = l, was = ''
    const put = (x, c) => { if (c !== was) { if (was) row.set(`${from},${x},${was}`, [from, x, was]); from = x; was = c } }
    for (let x = l; x < r;) {
      const d = f(x + .5, y + step / 2)
      if (d >= .5) { put(x, ''); x += Math.max(1, Math.floor((d - .5) * .7)); continue }
      if (d < -5.5) { put(x, INK); x += Math.max(1, Math.floor((-d - 5.5) * .7)); continue }
      put(x, tone(x + .5, y + step / 2, d)); x += Math.max(1, calm(x))
    }
    put(r, '')
    const next = new Map()
    for (const [key, [a, z, c]] of row) { const o = open.get(key); if (o) { o[3] += step; next.set(key, o); open.delete(key) } else { const o = [a, y, z - a, step, c]; out.push(o); next.set(key, o) } }
    open = next
  }
  return out.length > most && step < 5 ? gooBoxes(goo, high, most, step + 1) : out
}

// His eyes, smooth in the same way. lid: 0 open to 1 shut. glad: two little arches.
function gooEyes(x, y, lid, glad, colour = [246, 251, 255], size = 1, fine = 3) {
  const out = [], ink = [7, 9, 13], shade = Array.from({ length: fine + 1 }, (_, k) => `rgb(${colour.map((c, i) => Math.round(ink[i] + (c - ink[i]) * k / fine)).join(',')})`)
  const hw = 3.5 * size, hh = 4.8 * size
  for (const side of [-1, 1]) {
    const cx = x + side * 5 * size, l = clamp(lid - (side > 0 ? .06 : 0), 0, .9), top = y - hh + l * 2 * hh, low = y + hh
    if (!glad && low - top > 5) out.push([Math.round(cx - hw + 1.6), Math.round(top + 2), Math.round(2 * hw - 3.2), Math.round(low - top - 4), shade[fine]])
    for (let j = Math.floor(y - hh) - 1; j <= Math.ceil(low); j++) {
      let from = 0, was = 0
      for (let i = Math.floor(cx - hw) - 1; i <= Math.ceil(cx + hw) + 1; i++) {
        const px = i + .5, py = j + .5
        let d
        if (glad) d = py > y + 1.6 * size ? 9 : Math.abs(Math.hypot(px - cx, py - y - 1.4 * size) - 3.1 * size) - 1.05 * size
        else { const my = (top + low) / 2, h = (low - top) / 2, r = Math.min(hw, h), ux = Math.abs(px - cx) - hw + r, uy = Math.abs(py - my) - h + r; d = Math.hypot(Math.max(ux, 0), Math.max(uy, 0)) + Math.min(Math.max(ux, uy), 0) - r }
        const k = Math.round(clamp(.5 - d, 0, 1) * fine)
        if (k !== was) { if (was) out.push([from, j, i - from, 1, shade[was]]); from = i; was = k }
      }
    }
  }
  return out
}

// One arm in the open, from him to where it holds. It's thin and quick, so it's a row of short slices, each with a soft one under it:
// a third of the boxes that the full shape takes, and arms were half of what he cost in the air.
const SOFT = 'rgba(150,182,200,.45)'          // the thin light round his arms in Chrome, so they can be seen on a dark chat
function gooArm(x0, y0, x1, y1, bend, w, r) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, flat = Math.abs(dx) > Math.abs(dy), soft = [], ink = [], round = (v) => Math.round(v * 2) / 2
  const at = (h) => { const b = bend * Math.sin(h * 3.1416); return [x0 + dx * h + dy / len * b, y0 + dy * h - dx / len * b] }
  // Steep: slices go down, each as wide as he is there. Flat: the other way round. A slice ends where the arm has moved a dot aside.
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)))
  const put = (a, b, mid, h) => {
    const slope = Math.min(1, (flat ? Math.abs(dy) : Math.abs(dx)) / Math.max(1, steps)), half = w * (1 + 1.4 * Math.abs(h * 2 - 1) ** 4) * Math.sqrt(1 + slope * slope), from = round(mid - half), size = round(2 * half), l = Math.min(a, b), n = Math.abs(b - a)
    soft.push(flat ? [l - .5, from - 1, n + 1, size + 2, SOFT] : [from - 1, l - .5, size + 2, n + 1, SOFT]); ink.push(flat ? [l, from, n, size, INK] : [from, l, size, n, INK])
  }
  let [px, py] = at(0), sum = 0, n = 0
  for (let i = 1; i <= steps; i++) {
    const [x, y] = at(i / steps), aside = flat ? y : x; sum += aside; n++
    if (i === steps || Math.abs(aside - (flat ? py : px)) >= 1 || n >= 14) { put(flat ? px : py, flat ? x : y, sum / n, (i - n / 2) / steps); px = x; py = y; sum = n = 0 }
  }
  for (const [u, v] of [[1, .42], [.8, .72], [.42, 1]]) ink.push([x1 - r * u, y1 - r * v, 2 * r * u, 2 * r * v, INK])
  soft.push([x1 - r * .88, y1 - r * .88, r * 1.76, r * 1.76, SOFT])
  return [...soft, ...ink]
}
// A bit of him that flew off.
const gooBit = (x, y, r) => [[x - r * .8, y - r * .8, r * 1.6, r * 1.6, SOFT], [x - r, y - r * .5, 2 * r, r, INK], [x - r * .5, y - r, r, 2 * r, INK]]

// A box as the app takes it. Rows are 16 dots, so it takes three decimals for two boxes to meet.
const fine = (v) => Math.round(v * 1e3) / 1e3
const gooPut = (Box) => ([x, y, w, h, colour]) => Box({ position: 'absolute', left: fine(x * DOT), top: fine(y * ROW), width: fine(w * DOT), height: fine(h * ROW), backgroundColor: colour })

// A number on a spring
const spring = (v, k, z) => ({ v, to: v, s: 0, step(dt) { for (let n = 0; n < 4; n++) { this.s += ((this.to - this.v) * k - this.s * z) * dt / 4; this.v += this.s * dt / 4 } } })
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k) }, part = (t, a, b) => clamp((t - a) / (b - a), 0, 1), blend = (a, b, k) => a + (b - a) * k
const HIGH = 26                      // how high the goo in a line is

// Going into the line of a command, the way he goes into a chat in Chrome. He winds up, throws two arms at it and leaps. The line
// turns into him: same place, same words, his eyes at the end. When it's done he swells up and bursts out.
class Dive {
  // row: l r y. from: his middle.
  constructor(row, from, high) {
    Object.assign(this, { row, from: { ...from, r: 14 }, high, phase: 'pour', t: 0, time: 0, hit: false, glad: false, blink: 1.3, look: 1, scan: null, room: 46 })
    this.front = spring(row.r - HIGH / 2, 210, 23); this.swell = spring(0, 260, 11); this.lid = spring(.3, 420, 32)
    this.ex = spring(from.x, 330, 27); this.ey = spring(from.y - 2, 330, 27); this.gx = spring(0, 260, 26); this.gy = spring(0, 260, 26)
    this.goo = { body: { ...this.from }, drops: [], box: null, wob: 0, time: 0 }
  }
  get over() { return !this.phase }
  get leaving() { return this.phase === 'out' }
  // He can only turn round once he's landed.
  leave(to) { if (this.phase === 'in' || (this.phase === 'pour' && this.t > .98)) { this.phase = 'out'; this.t = 0; this.glad = false; this.scan = null; this.from = { ...to, r: 14 } } }
  please() { if (this.phase === 'in' && !this.glad) { this.glad = true; this.scan = null; this.t = 0; this.swell.s = 7 } }
  // The line grew or shrank: his eyes stay at the end of it.
  reach(r) { const d = r - this.row.r; this.row.r = r; if (this.hit && !this.leaving) this.ex.v += d }
  // Another command came right behind it: he reads on.
  again() { if (this.phase === 'in' && this.glad) { this.glad = false; this.t = 0; this.swell.s = 5 } }
  shift(d) { this.row.y += d; this.ey.v += d; this.ey.to += d; if (this.phase === 'pour') this.from.y += this.hit ? d : 0 }
  // Never more than a hand's width at a time, however seldom the app draws him.
  step(dt) {
    const { x, y } = this.goo.body
    for (let left = dt; left > .0005 && this.phase; left -= .01) { this.tick(Math.min(left, .01)); if (Math.hypot(this.goo.body.x - x, this.goo.body.y - y) > 28) break }
  }
  tick(dt) {
    const b = this.row, f = this.from, h = HIGH, cy = b.y, cx = b.r - h / 2, far = Math.hypot(cx - f.x, cy - f.y) || 1, nx = (cx - f.x) / far, ny = (cy - f.y) / far
    // A long way takes a little longer.
    const slow = clamp(far / 420, 1, 2.2), flying = this.phase === 'pour' ? this.t > .4 && this.t < .72 : this.phase === 'out' && this.t > .36 && this.t < .74
    this.t += dt / (flying ? slow * (this.pace || 1) : 1); this.time += dt; this.swell.step(dt)
    const t = this.t, arc = Math.min(58, 14 + far * .17), drops = [], head = h * .56, rest = { x: b.r - 23, y: cy }, near = Math.min(1, 95 / far)
    let body, box = null, ride = false, wob = 0
    if (this.phase === 'pour') {
      const back = Math.sin(part(t, .02, .5) * Math.PI) ** 1.5 * 24, k = part(t, .4, .72) ** 1.9, land = part(t, .7, .86), up = Math.sin(k * Math.PI) * arc
      body = { x: blend(f.x, cx, k) - nx * back * (1 - k), y: blend(f.y, cy, k) - ny * back * (1 - k) - up + back * .25, r: blend(f.r * (1 + .22 * Math.sin(part(t, .06, .72) * Math.PI)), head, land) }
      if (!this.hit) for (const [i, from, to] of [[0, .16, .32], [1, .24, .4]]) {
        const reach = 1 - (1 - part(t, from, to)) ** 3; if (!reach) continue
        // Two arms ahead of him, as long as they can be and still look like arms.
        const ax = blend(f.x, i ? cx - 40 : cx, near + (1 - near) * k), ay = blend(f.y, cy, near + (1 - near) * k)
        drops.push({ x: blend(f.x, ax, reach), y: blend(f.y, ay, reach) - Math.sin(reach * Math.PI) * 16 * (i ? 1 : -1), r: blend(3, 5.5, reach), l: 0, w: blend(1.9, 3.2, k), bend: (i ? -1 : 1) * 12 * (1 - reach) + (i ? -7 : 7) * (1 - k) * reach })
      }
      // The last of him trails behind.
      if (k > .02 && !this.hit) { const lag = Math.max(part(t, .4, .72) ** 3.1, k - 65 / far); drops.push({ x: blend(f.x, cx, lag), y: blend(f.y, cy, lag) - Math.sin(lag * Math.PI) * arc, r: f.r * .5 * (1 - k * .5), l: 0, w: 2.6, bend: 0 }) }
      if (k >= 1 && !this.hit) { this.hit = true; this.ex.v = rest.x; this.ey.v = rest.y; this.swell.s = 13; this.front.v = b.r - h; this.front.s = -900 }
      if (this.hit) {
        this.front.to = b.l; this.front.step(dt); box = this.pool(h * (1 + this.swell.v * .5), this.front.v)
        this.splash(drops, t - .72, b.r - 20, cy); body = { x: rest.x, y: rest.y, r: head * (1 + this.swell.v * .35) }
        wob = Math.min(2, Math.abs(this.front.s) * .0016)
      }
      ride = !this.hit; this.lid.to = t < .4 ? .42 : t < .74 ? 0 : t < .9 ? .9 : .2
      if (t > 1.25 && Math.abs(this.front.v - b.l) < .8) { this.phase = 'in'; this.t = 0 }
    } else if (this.phase === 'in') {
      this.front.v = this.front.to = b.l; box = this.pool(h * (1 + this.swell.v * .4), b.l); body = { x: rest.x, y: rest.y, r: head * .9 }
      this.live(dt)
      // Reading, a lump of him travels along under the words.
      if (!this.glad) { const n = (t % 1.25) / 1.25; this.scan = { x: blend(b.l + 16, b.r - 48, smooth(n)), r: h * .46 + 4.5 * Math.sin(n * Math.PI) }; drops.push({ ...this.scan, y: cy, l: 7, w: 0 }) }
    } else {
      const full = smooth(part(t, 0, .3)), fly = part(t, .36, .74), k = 1 - (1 - fly) ** 2.1, gone = part(t, .44, .6), shake = Math.sin(t * 70) * 1.2 * part(t, .1, .34) * (1 - part(t, .34, .38)), big = blend(head, f.r * 1.4, full)
      this.front.v = blend(b.l, b.r - h * 1.1, full)
      if (gone < .9) box = this.pool(h * (1 - gone * .85), blend(this.front.v, b.r - 5, gone))
      const past = Math.sin(part(t, .66, 1) * Math.PI) * 6 * (1 - part(t, .66, 1))
      body = { x: blend(rest.x + shake, f.x, k) - nx * past, y: blend(rest.y, f.y, k) - Math.sin(k * Math.PI) * arc - ny * past, r: blend(big, f.r, part(t, .4, .74)) }
      // The strand lets go of the line and springs back.
      const snap = Math.max(part(t, .56, .74) ** 2, fly && 1 - 75 / Math.max(75, Math.hypot(body.x - rest.x, body.y - rest.y)))
      if (t > .36 && snap < 1) drops.push({ x: blend(b.r - h * .5, body.x, snap), y: blend(cy, body.y, snap), r: blend(6, 2.5, snap), l: 0, w: blend(4.5, 1.6, k), bend: Math.sin(t * 34) * 5 * snap })
      this.splash(drops, t - .36, b.r - 20, cy); ride = true; wob = 1.2 * Math.sin(part(t, 0, .44) * Math.PI)
      this.lid.to = t < .34 ? .72 : t < .7 ? 0 : .3; this.gx.to = -nx * 1.8; this.gy.to = -ny * 1.2
      if (t > 1.02) this.phase = ''
    }
    const tx = ride ? body.x : rest.x, ty = ride ? body.y - 2 : rest.y - .5
    if (ride) { const k = Math.min(1, dt * 60); this.ex.v += (tx - this.ex.v) * k; this.ey.v += (ty - this.ey.v) * k; this.ex.s = this.ey.s = 0 } else { this.ex.to = tx; this.ey.to = ty; this.ex.step(dt); this.ey.step(dt) }
    this.gx.step(dt); this.gy.step(dt); this.lid.step(dt)
    this.goo = { body, drops, box, wob, time: this.time, quick: true, lit: !box }
  }
  // Three bits of goo thrown up where he goes in or comes out.
  splash(drops, t, x, y) {
    if (t <= 0 || t > .55) return
    for (const [vx, vy, r] of [[-150, -1, 4.2], [-55, -.72, 3.2], [70, -.9, 3.6]]) { const v = vy * Math.sqrt(2 * 1500 * Math.max(8, this.room)), py = y + v * t + 750 * t * t; if (py < y + 6) drops.push({ x: x + vx * t, y: py, r: r * (1 - part(t, .34, .55)) + .1, l: 0, w: 0 }) }
  }
  pool(high, left) {
    const { l, r, y } = this.row, w = Math.max(4, r - left), full = part(w, (r - l) * .75, r - l)
    return { x: r - w / 2, y, w, h: high, r: blend(high / 2, 9, smooth(full)) }
  }
  live(dt) {
    const t = this.t
    this.look -= dt; this.blink -= dt
    if (this.glad) { this.gx.to = 0; this.gy.to = -Math.max(0, Math.sin(t * 5)) * 1.6 } else { this.gx.to = -4.5 + 6 * smooth((t % 1.25) / 1.25); this.gy.to = .6 }
    if (this.blink < 0) this.blink = 1.6 + Math.random() * 2.4
    this.lid.to = this.blink < .09 ? .9 : .12
  }
  // The words are written on him only while he fills the whole line. On his way in or out they'd clash with the ones he uncovers.
  get settled() { return Boolean(this.goo.box) && (this.phase === 'in' || (this.phase === 'pour' && this.hit && Math.abs(this.front.v - this.row.l) < 6)) }
}
