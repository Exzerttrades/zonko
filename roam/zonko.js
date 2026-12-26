// Zonko loose in the chat. The desktop app lets a mod float plain boxes over the conversation and says where the text is,
// so he's painted from small boxes, stops only where nothing is written, and passes behind the words on his way.
const DOT = 1 / 7                    // one of his dots, in columns: a cell in the app is 7 by 16
const TALL = 16 / 7                  // how much taller than wide a character cell is
const ROW = DOT / TALL               // the same dot, in rows
const MID = { x: 23.6, y: 34 }, HALF = 17   // the middle of his body in a picture, and from there to his feet
const near = (v) => Math.round(v * 100) / 100      // the app takes at most 100,000 characters a drawing, so no long tails
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), any = (list) => list[Math.floor(Math.random() * list.length)], between = (a, b) => a + Math.random() * (b - a)


// ---- pictures ----
const number = (code) => code - FIRST - (code > 92)
const shown = new Map()              // move -> its pictures, unpacked once
function pictures(name) {
  if (shown.has(name)) return shown.get(name)
  let last = new Uint8Array(W * H)
  const list = MOVES[name].px.map((text) => {
    const now = last.slice()
    for (let i = 0, p = 0; i < text.length; i += 2) {
      const colour = number(text.charCodeAt(i)), n = number(text.charCodeAt(i + 1))
      if (colour !== SAME) now.fill(colour, p, p + n)
      p += n
    }
    return (last = now)
  })
  shown.set(name, list)
  return list
}
const pictureAt = (name, frame) => { const { at } = MOVES[name]; let i = at.length - 1; while (i && at[i] > frame) i--; return i }

// On the move he's painted in fewer colours, each one going to its nearest neighbour that keeps his edge and his shine.
const PLAIN = COLOURS.map((_, i) => ({ 2: 1, 3: 4, 7: 5, 6: 8, 13: 10, 14: 12, 19: 16, 21: 22, 20: 18 })[i] ?? i)
const plainly = (dots) => dots.map((c) => PLAIN[c])

// Turned pictures need more room around them.
const BIG = 76, OFF = { x: BIG / 2 - MID.x, y: BIG / 2 - MID.y }
// long: how much longer he is along his way, and so how much thinner across it. way: which way that is, in degrees.
function turned(dots, degrees, flip, long = 0, way = 0) {
  const out = new Uint8Array(BIG * BIG), a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), wc = Math.cos(way * Math.PI / 180), ws = Math.sin(way * Math.PI / 180), thin = 1 - long * .6
  for (let y = 0; y < BIG; y++) for (let x = 0; x < BIG; x++) {
    let dx = x + .5 - BIG / 2, dy = y + .5 - BIG / 2
    if (long) { const along = (wc * dx + ws * dy) / (1 + long), across = (wc * dy - ws * dx) / thin; dx = wc * along - ws * across; dy = ws * along + wc * across }
    let u = c * dx + s * dy; const v = Math.floor(c * dy - s * dx + MID.y)
    if (flip) u = -u
    u = Math.floor(u + MID.x)
    if (u >= 0 && v >= 0 && u < W && v < H) out[y * BIG + x] = dots[v * W + u]
  }
  return out
}
// Few boxes that make a picture. His whole outline goes down first in his commonest colour, then the other colours on top, commonest first.
// A box may run under what's painted after it, which saves most of the small ones.
// The same black as the goo, with only a breath of colour in the light on him. His orange stays.
COLOURS.forEach((c, i) => {
  if (!c || /^#f[07]/.test(c)) return
  const rgb = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)), grey = (rgb[0] * 3 + rgb[1] * 6 + rgb[2]) / 10, deep = Math.min(1, .3 + (grey / 235) ** 1.1)
  COLOURS[i] = `#${rgb.map((v) => Math.round((grey + (v - grey) * .55) * deep).toString(16).padStart(2, '0')).join('')}`
})
// Where his outline steps, a half see-through dot goes in the corner. That's what takes the stairs out of it.
const HALF_SEEN = COLOURS.length
for (const c of COLOURS.slice()) COLOURS.push(c && `rgba(${[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(',')},.5)`)
function boxes(dots, w, h) {
  const out = [], soft = [], open = new Map(), many = new Uint32Array(COLOURS.length)
  for (const c of dots) many[c]++
  many[0] = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const at = y * w + x; if (dots[at]) continue
    const side = dots[at - 1] || dots[at + 1], over = dots[at - w] || dots[at + w]
    if (side && over) soft.push([x, y, 1, 1, HALF_SEEN + Math.min(side, over)])
  }
  const order = [...many.keys()].filter((c) => many[c]).sort((a, b) => many[b] - many[a]), rank = new Uint8Array(COLOURS.length)
  order.forEach((c, i) => { rank[c] = i + 1 })
  for (let y = 0; y <= h; y++) {
    const spans = new Map()
    if (y < h) for (let x = 0; x < w; x++) if (dots[y * w + x]) { const from = x; while (x < w && dots[y * w + x]) x++; spans.set(from * 256 + x, 1) }
    for (const [key, top] of open) if (!spans.has(key)) { out.push([key >> 8, top, (key & 255) - (key >> 8), y - top, order[0]]); open.delete(key) }
    for (const key of spans.keys()) if (!open.has(key)) open.set(key, y)
  }
  const over = dots.map((c) => rank[c]), done = new Uint8Array(w * h)
  const where = order.map(() => [])
  over.forEach((k, at) => { if (k > 1) where[k - 1].push(at) })
  for (let k = 2; k <= order.length; k++) for (const at of where[k - 1]) {
    if (done[at]) continue
    const x = at % w, y = (at - x) / w
    let r = x, end = x + 1, best = null
    // The widest box, or a narrower and taller one: whichever covers more of what's left.
    for (; r < w && over[y * w + r] >= k; r++) if (over[y * w + r] === k && !done[y * w + r]) end = r + 1
    for (let right = end, go = 0; right > x && go < 3; right = x + ((right - x) >> 1), go++) {
      let left = 0, count = 0, low = y + 1
      down: for (let b = y; b < h; b++) {
        for (let i = b * w + x, to = b * w + right; i < to; i++) { if (over[i] < k) break down; if (over[i] === k && !done[i]) count++ }
        if (count > left) { left = count; low = b + 1 } else if (b - low > 6) break
      }
      if (!best || left > best.left) best = { left, right, low }
    }
    for (let b = y; b < best.low; b++) for (let i = x; i < best.right; i++) if (over[b * w + i] === k) done[b * w + i] = 1
    out.push([x, y, best.right - x, best.low - y, order[k - 1]])
  }
  return [...soft, ...out]
}

const LOOKS = ['left', 'right', 'mull', 'right', 'left', 'mull', 'stretch'], ODD = ['melt', 'gum', 'puddle'], CALM = ['left', 'right', 'mull']
const UNDER = 42                     // this far below the edge of the message box he's out of sight
const SLOW = ['breathe', 'doze', 'sleep', 'peek', 'rubber', 'nod', 'work', 'melt', 'gum', 'puddle']       // little changes in these, so fewer looks do
const SLEEPY = 8 * 60, SHOW_OFF = 6 * 60     // seconds of quiet

const ending = (p) => { const spin = p.acts.at(-1).flips || 0, x = Math.random(); return spin > 2 || (spin > 1 && x < .2) ? 'dizzy' : x < .55 ? 'stick' : x < .8 ? 'wobble' : 'splat' }

class Zonko {
  constructor(surface) {
    Object.assign(this, { surface, arms: new ZonkoArms.Arms(), clip: 'breathe', flip: false, t: 0, queue: [], solid: [], quiet: 0, next: between(6, 12), lean: 0, tense: 0, heard: null, looks: 0, flees: [], cache: new Map(), covered: 0, edge: 0, top: 0, been: [0, 0, 0, 0], past: [], tossed: [], throws: [], sway: 0, slide: 0, away: false, working: false, roam: true, beat: 34, give: spring(0, 520, 17), way: 0, lines: 0, naps: 0, lastTrick: 0, gap: 8, swings: 3 })
  }
  // ---- the page ----
  measure() {
    const s = this.surface
    const w = s.columns / DOT, h = s.rows / ROW, first = !this.w && w
    const solid = s.beneath.map((b) => ({ l: b.x / DOT, t: b.y / ROW, r: (b.x + b.columns) / DOT, b: (b.y + b.rows) / ROW, words: b.kind === 'conversation' }))
    // Where the app would cut him off at the top, he doesn't go.
    this.top = Math.max(0, ...solid.filter((b) => !b.words && b.t < 2 && b.r - b.l > w * .8 && b.b < h * .8).map((b) => b.b))
    // All of this hangs from the message box, so in a taller window everything is further down here and looks the same to the person.
    const taller = first ? 0 : h - this.h
    this.w = w; this.h = h; this.solid = solid
    if (first && this.hidden) { this.away = true; return }
    if (first) return this.enter(this.at)
    if (this.away) return
    if (taller) { this.move(taller); this.spot.y += taller; this.plan = this.reply = null }
    // The line can scroll, and he goes with it at once.
    if (this.inside) { const l = this.line(); if (l) this.inside.shift(l.y - this.inside.row.y); return }
    if (this.held) return
    if (this.spot.on && !this.reply) this.ride()
    else if (this.spot.floor && this.still && !(this.spot.behind ? this.x > 18 && this.x < w - 18 : this.free(this.x, this.y))) this.lost = true
  }
  // He never just appears. He was here a moment ago, or he climbs up from behind the message box.
  enter(at) {
    if (this.leaving) { this.leaving = false; this.go.let_go(); return this.travel(this.home(this.x)) }       // called back before he was down
    this.inside = this.job = null; this.away = false; this.slide = 0; this.fall = this.held = this.plan = this.reply = null; this.arms.tugs = []
    const home = this.home(), near = at && this.spots().map((p) => ({ p, d: Math.hypot(p.x - at.x, p.y - this.h + at.up) })).sort((a, b) => a.d - b.d)[0]
    if (near) { this.x = at.x; this.y = this.h - at.up; this.spot = near.p; if (near.d < 3) { this.x = near.p.x; this.y = near.p.y; this.play('breathe'); this.hangOn() } else this.travel(near.p); return }
    this.x = home.x; this.y = this.h + UNDER
    this.set(home, new ZonkoArms.Haul([{ x: home.x, y: home.y }], { foot: HALF }), 'land')
  }
  // Down behind the message box, when a question comes up and he'll sit beside it.
  leave() {
    if (this.away || this.leaving) return
    const home = this.home(this.x)
    this.inside = this.job = null
    this.leaving = true; this.fall = this.held = this.plan = this.reply = this.pose = this.cheer = null; this.sway = this.slide = 0
    this.set({ x: home.x, y: this.h + UNDER, under: true }, new ZonkoArms.Haul([{ x: home.x, y: home.y - 8 }, { x: home.x, y: this.h + UNDER }], { fast: 1.5 }), 'breathe')
  }
  // ---- in the line of the command that's running ----
  // The row at the end of the chat says what Claude is doing. That's the lowest line there is.
  line() {
    const words = this.solid.filter((s) => s.words && s.b < this.h && s.r - s.l > 8), low = Math.max(...words.map((s) => s.b))
    const row = words.filter((s) => s.b > low - 9)
    if (!row.length) return null
    const l = Math.min(...row.map((s) => s.l)), end = Math.max(...row.map((s) => s.r)), t = Math.max(low - 24, Math.min(...row.map((s) => s.t)))
    // The end of the row is left free: that's where the time is.
    const last = row.reduce((a, b) => (b.l > a.l ? b : a)), timed = row.length > 1 && last.r - last.l < 70, need = l + 48 + (this.words?.length ?? 0) / DOT
    const free = timed ? last.l - 5 : end - l > 200 ? clamp(need, end - 40, end + 12) : end + 12
    return { l: Math.max(4, l - 11), r: Math.min(this.w - 4, Math.max(l + 110, free)), y: (t + low) / 2 }
  }
  // Right into it. roam/goo.js has how that goes.
  dive(job) {
    const l = this.away || this.leaving || this.held || this.surface.isMotionReduced || this.y > this.h - HALF + 6 ? null : this.line()      // climbing up from behind the message box he finishes that first
    if (!l) return
    if (this.go) { this.go.let_go?.(); this.go = null }
    this.job = job; this.intent = this.feeling = null; this.fall = this.plan = this.reply = this.pose = this.cheer = null; this.sway = this.slide = this.lean = this.tense = this.vx = this.vy = 0; this.arms.tugs = []; this.lost = 0; this.wake()
    this.inside = new Dive(l, { x: this.x, y: this.y }, this.h); this.inside.room = clamp(l.y - this.top - 20, 8, 46)
  }
  // While he's in there: on when the line grows, glad when it worked, and out when it's over or the line is gone.
  wade(dt) {
    const g = this.inside, now = this.line()
    if (now) { this.lost = 0; g.row.l = now.l; const r = this.job?.state === 'in' ? now.r : Math.max(now.r, g.row.r); g.reach(g.row.r + (r - g.row.r) * (1 - Math.exp(-dt * 16))) } else this.lost += dt
    // Where the app draws him seldom, his leap takes a little longer, so it's still a leap and not two places.
    g.pace = clamp(this.beat / 42, 1, 1.35)
    if (this.job?.state === 'ok') g.please(); else if (this.job?.state === 'in') g.again()
    if (!g.leaving && (!this.job || this.lost > .5)) { const at = this.home(clamp(g.row.r + 30, 40, this.w - 40)); this.spot = at; g.leave({ x: at.x, y: Math.min(at.y, this.h - HALF) }) }
    g.step(dt)
    this.x = g.goo.body.x; this.y = g.goo.body.y
    if (!g.over) return
    this.inside = this.job = null; this.lost = false; this.x = this.spot.x; this.y = this.spot.y; this.play('land'); this.next = between(6, 12)
  }
  // Everything of his, up or down, with whatever he's in the middle of.
  move(d) {
    this.y += d; this.go?.shift(d)
    for (const a of this.arms.tugs) { a.y += d; a.gy += d; a.fy += d }
    for (const p of this.arms.drops) p.y += d
  }
  get still() { return !this.go && !this.held && !this.fall }
  hits(x, y, pad = 1) { return this.solid.some((s) => x + 16 + pad > s.l && x - 16 - pad < s.r && y + HALF - 1 > s.t && y - HALF - pad < s.b) }
  free(x, y) { return x > 20 && x < this.w - 20 && y > this.top + 22 && y <= this.h - HALF + 1 && !this.hits(x, y) }
  // On top of the message box, where there's nothing written behind him if possible.
  home(near = this.w - 60) {
    const y = this.h - HALF
    for (let d = 0; d < this.w; d += 12) for (const x of [near - d, near + d]) if (x > this.edge + 34 && this.free(x, y)) return { x, y, floor: true }
    return { x: clamp(near, this.edge + 36, Math.max(24, this.w - 24)), y, floor: true, behind: true }
  }
  // Everywhere he could sit: on a line of text, hanging under one, off the end of one, or on the message box.
  spots() {
    const out = [], add = (p) => { if (this.free(p.x, p.y)) out.push(p) }
    for (let x = this.edge + 44; x < this.w - 30; x += 47) add({ x: x + between(-8, 8), y: this.h - HALF, floor: true })
    for (const s of this.solid) {
      if (!s.words || s.r - s.l < 24) continue
      const on = { l: s.l, r: s.r, h: s.b - s.t }
      for (const x of [s.r - 15, s.l + 15, between(s.l + 15, s.r - 15)]) {
        add({ x, y: s.t - HALF - .5, on, dy: -HALF - .5 })
        add({ x, y: s.b + HALF + 15, on, dy: s.b - s.t + HALF + 15, hang: { x: 0, y: -HALF - 14 } })
      }
      add({ x: s.r + 30, y: (s.t + s.b) / 2 + 15, on, dy: (s.b - s.t) / 2 + 15, hang: { x: -29, y: -15 } })
    }
    return out
  }
  // His line of text scrolled: he goes along with it, or finds somewhere else.
  ride() {
    const { on, dy } = this.spot
    let best = null
    for (const s of this.solid) if (Math.abs(s.l - on.l) < 3 && Math.abs(s.r - on.r) < 3 && Math.abs(s.b - s.t - on.h) < 4 && (!best || Math.abs(s.t + dy - this.spot.y) < Math.abs(best.t + dy - this.spot.y))) best = s
    const d = best ? best.t + dy - this.spot.y : 0
    this.lost = !best || Math.abs(d) > 200
    // He catches up in a few drawings, whether he's sitting on it or on his way there.
    if (!this.lost && Math.abs(d) > .4) { this.spot.y += d; this.slide += d }
  }
  hangOn() { if (!this.spot.hang) return; const a = this.arms.tug({ x: this.x, y: this.y }, this.x + this.spot.hang.x, this.y + this.spot.hang.y, .1); a.stay = true; this.sway = 1 }
  // ---- moves ----
  play(...moves) { this.clip = moves[0].replace(/[<]/, ''); this.flip = moves[0].endsWith('<'); this.t = 0; this.queue = moves.slice(1); this.from = undefined }
  idle() {
    if (this.quiet > SLEEPY && !this.working) return this.asleep++ ? (this.asleep % 9 === 0 ? 'rubber' : this.asleep % 9 === 4 ? 'peek' : 'sleep') : 'doze'
    this.asleep = 0
    if ((this.rested = !this.rested)) return 'breathe'
    if (this.working && Math.random() < .6) return 'work'
    if (this.quiet > SLEEPY * .75 && !this.nodded) { this.nodded = true; return 'nod' }       // he can hardly keep his eyes open
    if (this.spot?.hang) return any(CALM)
    if (++this.looks % 5 === 0) return any(ODD.filter((m) => m !== 'puddle' || this.spot?.floor))
    return any(LOOKS)
  }
  advance(dt) {
    this.t += dt
    const { n } = MOVES[this.clip], f = this.t * 30
    if (this.clip === 'step' && this.still) {
      if (this.from === undefined) this.from = this.x
      const k = clamp((f - 5) / 9, 0, 1); this.x = this.from + (this.flip ? -1 : 1) * 46 * k * k * (3 - 2 * k); this.spot.x = this.x
    }
    if (f < n) return
    const next = this.queue.shift() ?? this.idle()
    const rest = this.queue; this.play(next); this.queue = rest
  }
  wake() { const was = this.asleep > 1; this.quiet = 0; this.nodded = false; this.asleep = 0; if (was && this.still) this.play('wake') }
  // ---- getting about ----
  set(spot, go, after) { this.intent = this.feeling = null; this.spot = spot; this.go = go; this.after = after; this.lost = false; this.queue = []; for (const a of this.arms.tugs) a.home = true }
  travel(spot) {
    const dx = spot.x - this.x, dy = spot.y - this.y, far = Math.hypot(dx, dy), foot = spot.hang ? 0 : HALF
    if (!spot.hang && !this.spot?.hang && far < 230 && dy > -30 && Math.random() < .5) {
      const vault = ZonkoTricks.vault({ x: this.x, y: this.y }, spot)
      if (vault && this.y > this.top + 100) return this.set(spot, new ZonkoTricks.Stunt(vault), any(['land', 'stick', 'wobble']))
    }
    const go = Math.abs(dx) > 150 && Math.abs(dy) < Math.abs(dx) * .8 && Math.min(this.y, spot.y) > this.top + 90 ? new ZonkoArms.Swing({ x: spot.x, y: spot.y }, { foot, top: this.top + 14, floor: this.h - HALF }) : new ZonkoArms.Haul([{ x: spot.x, y: spot.y }], { foot })
    this.set(spot, go, spot.hang ? 'breathe' : 'land')
  }
  band(y) { return clamp(Math.floor((y - this.top) / (this.h - this.top) * 4), 0, 3) }
  // He sees it before he goes: a look that way, and then off.
  goSoon(spot) { this.intent = { spot, t: between(.4, .75) }; this.play(spot.x < this.x ? 'left' : 'right') }
  wander() {
    const spots = this.spots(), all = spots.map((p) => ({ p, d: Math.hypot(p.x - this.x, p.y - this.y) })).filter(({ d }) => d > 70)
    // While Claude writes he watches it, from the last few lines, and keeps to that.
    const low = Math.max(0, ...this.solid.filter((b) => b.words && b.b < this.h).map((b) => b.b))
    if (this.working && low) {
      const by = all.filter(({ p }) => p.on && Math.abs(p.y - low) < 95)
      if (by.length && (Math.abs(this.y - low) > 95 || Math.random() < .4)) return this.goSoon(any(by).p)
      if (Math.abs(this.y - low) <= 95) return this.play(any(['work', 'mull', 'left']))
    }
    // Reading: down a line at a time, a hop each.
    if (this.spot.on && !this.spot.hang && this.lines < 5 && Math.random() < .55) {
      const next = spots.filter((p) => p.on && !p.hang && p.y > this.y + 12 && p.y < this.y + 90 && Math.abs(p.x - this.x) < 420).sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0]
      if (next) { this.lines++; return this.travel(next) }
    }
    this.lines = 0
    // Mostly to where he hasn't been for a while, so he gets the whole height of the chat.
    const pick = all.map((q) => ({ p: q.p, luck: Math.random() ** ((1 + this.been[this.band(q.p.y)] / 8) / (q.p.on ? 3 : 1)) })).sort((a, b) => b.luck - a.luck)[0]
    if (pick) this.goSoon(pick.p)
  }
  // A hand on the text next to him, twice.
  feel(dt) {
    const f = this.feeling; f.t += dt
    if (!f.arm) {
      if (f.t < .5) return
      const c = { x: this.x, y: this.y }, to = this.solid.filter((b) => b.words).map((b) => ({ x: clamp(c.x, b.l, b.r), y: clamp(c.y, b.t, b.b) })).map((q) => ({ ...q, d: Math.hypot(q.x - c.x, q.y - c.y) })).filter((q) => q.d > 24 && q.d < 110).sort((a, b) => a.d - b.d)[0]
      if (!to) { this.feeling = null; return }
      f.to = to; f.arm = this.arms.tug(c, to.x, to.y, .24); f.n = 0; return
    }
    if (f.arm.t < 1 || f.arm.hit > .05) return
    if (++f.n > 1) { f.arm.home = true; this.feeling = null; this.give.s -= 1.6; return }
    Object.assign(f.arm, { fx: f.to.x + (this.x - f.to.x) * .22, fy: f.to.y + (this.y - f.to.y) * .22, t: 0, time: .16 })
  }
  // How long until he's off again. When nobody has done anything for a while he takes it slower.
  rest() { const slow = this.quiet > 150 ? 2.5 : 1; return this.working ? between(9, 18) : slow * (this.spot.hang ? between(5, 9) : this.spot.floor ? between(2.5, 6) : between(3, 7)) }
  flee() {
    const now = Date.now(); this.flees = [...this.flees.filter((t) => now - t < 15000), now]
    const near = this.flees.length < 3 ? this.spots().sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0] : null
    this.travel(near ?? this.home(this.x)); this.next = this.flees.length < 3 ? between(15, 30) : 45
  }
  // Tricks are worked out ahead, a little every tick, so he always lands somewhere empty.
  lands() { return this.spots().filter((p) => !p.hang).map((spot) => ({ x: spot.x, y: spot.y, on: spot.on ?? 'floor', spot, w: (spot.on ? 1.5 : 0) - Math.min(2, this.been[this.band(spot.y)] / 30) })) }
  get box() { return { on: this.spot?.floor ? 'floor' : '', l: 20, r: this.w - 20, t: this.top + 22, b: this.h - HALF } }
  // Never the same one twice running.
  trick(first) {
    const weights = { run: 5, keep: 3, chain: 3, wall: 3, giant: 2, sling: 1.5, bounce: 1, zip: 3, yoyo: 2.5, cannon: 2, roll: this.spot.floor ? 3.5 : 0 }
    const left = Object.entries(weights).filter(([, n]) => n).map(([k, n]) => [k, k === first ? 2 : Math.random() ** (1 / (n * (k === this.past[0] ? .02 : k === this.past[1] ? .3 : 1)))]).sort((a, b) => b[1] - a[1]).map(([k]) => k)
    this.plan = { left: left.slice(0, 4), lands: this.lands(), box: this.box, now: null }
  }
  think() {
    const p = this.plan
    if (!this.still) return
    // The app runs this many times slower than a browser page does, so he takes the best he's found in about a third of a second.
    if (p.now && !p.now.done && !(p.now.best && p.looks >= 10) && p.looks < (p.now.kind === 'run' ? 25 : 12)) { p.looks++; p.now.work(4); return }
    const best = p.now?.best
    // The text moved while he was thinking, so this no longer starts where he is.
    if (best && Math.hypot(p.now.from.x - this.x, p.now.from.y - this.y) > 2) { this.plan = null; this.later = .3; return }
    if (best) { this.x = p.now.from.x; this.y = p.now.from.y }
    if (best) { this.past = [p.now.kind, ...this.past].slice(0, 2); this.lastTrick = 0; this.gap = between(7, 19); this.plan = null; this.set(best.land.spot, new ZonkoTricks.Stunt(best), best.end ?? ending(best)); return }
    const kind = p.left.shift()
    if (kind && p.lands.length) { p.looks = 0; p.now = new ZonkoTricks.Plan(kind, { x: this.x, y: this.y }, p.box, p.lands); return }
    this.plan = null; this.inPlace()       // no room for a big one
  }
  inPlace() {
    const up = clamp(this.y - this.top - 24, 16, 90), vy = -Math.sqrt(2 * 1900 * up), T = -2 * vy / 1900
    const spot = this.spot?.hang ? this.home(this.x) : this.spot
    if (spot !== this.spot) return this.travel(spot)
    this.set(spot, new ZonkoTricks.Stunt({ acts: [{ k: 'coil', T: .16 }, { k: 'fly', x: this.x, y: this.y, vx: 0, vy, T, flips: 1, d: any([-1, 1]) }], land: spot }), 'stick')
  }
  // ---- thrown ----
  // What he does with a throw goes by how hard, which way and what's there. He's thrown first and has the idea on the way.
  thrown(v, mouse) {
    const now = Date.now(), speed = Math.hypot(v.x, v.y), k = Math.min(1, 1200 / speed), from = { x: this.x, y: this.y, vx: v.x * k, vy: v.y * k }, box = { ...this.box, mouse }, lands = this.lands()
    this.throws = [...this.throws.filter((t) => now - t < 20000), now]
    if (speed < 330 || lands.length < 3) return false
    for (const l of [...lands].sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y)).slice(0, 2)) l.mouse = true       // where your hand is
    const T = from.vy > 0 ? clamp((box.b - from.y - 12) / (from.vy + 200) * .5, .035, .3) : clamp((from.y - box.t) / -from.vy * .8, .035, .3), at = ZonkoTricks.after(from, T)
    const go = new ZonkoTricks.Stunt({ acts: [{ k: 'toss', T, y: 0 }], land: null })
    go.v = { x: from.vx, y: from.vy }; go.lean0 = go.lean = this.lean || 0
    this.go = go; this.after = 'land'; this.queue = []
    this.reply = { go, at, box: { ...box, b: Math.max(box.b, at.y + 2) }, lands, left: ZonkoTricks.answers(v, box, from, this.tossed, Math.min(3, this.throws.length - 1)), now: null, looks: 0 }
    return true
  }
  answer() {
    const r = this.reply
    if (this.go !== r.go) { this.reply = null; return }
    const until = Date.now() + 8
    do {
      if (!r.now) { const kind = r.left.shift(); if (!kind) return; r.looks = 0; r.now = new ZonkoTricks.Plan(kind, { x: r.at.x, y: r.at.y, vx: r.at.vx, vy: r.at.vy }, r.box, r.lands) }
      r.now.work(Math.max(1, until - Date.now()))
      if (!r.now.done && !(r.now.best && ++r.looks > 1) && r.looks < 3) { r.looks += r.now.best ? 0 : 1; return }
      const { best, kind } = r.now
      r.now = null
      if (!best) continue
      r.go.acts.push(...best.acts); r.go.land = best.land; this.spot = best.land.spot; this.lost = false; this.after = best.end ?? ending(best); this.tossed = [kind, ...this.tossed].slice(0, 2); this.reply = null
      return
    } while (Date.now() < until)
  }
  moment(kind) {
    if (this.inside) return
    this.wake()
    if (kind === 'cheer' || kind === 'trick') return this.trick()
    if (kind === 'tests') return this.trick(any(['bounce', 'sling', 'chain']))
    if (kind === 'learned') { if (this.still) this.play('done'); this.later = 2.6; return }
    const move = { notice: 'poke', count: 'work', alert: 'spike' }[kind]
    if (move && this.still) this.play(move)
  }
  // ---- being picked up ----
  pointer(e) {
    const x = (e.fine?.x ?? e.x + .5) / DOT, y = (e.fine?.y ?? e.y + .5) / ROW
    if (e.type === 'down' && !this.away && !this.leaving && !this.inside && Math.hypot(x - this.x, y - this.y) < 30) {
      this.wake(); this.held = { x, y, far: 0 }; return true
    }
    const h = this.held
    if (!h) return false
    if (e.type === 'move') {
      h.far += Math.hypot(x - h.x, y - h.y); h.x = x; h.y = y
      if (h.far > 5 && !h.up) {
        Object.assign(h, { up: true, cx: this.x, cy: this.y, vx: 0, vy: 0, lean: 0, e: 0, rope: clamp(Math.hypot(x - this.x, y - this.y), 14, 70) })
        this.slide = 0; this.leaving = false; this.go = this.fall = this.plan = this.reply = this.intent = this.feeling = this.cheer = null; for (const a of this.arms.tugs) a.home = true; this.play('air')
        h.arm = this.arms.tug({ x: this.x, y: this.y }, x, y, .01); h.arm.t = 1; h.arm.free = true
      }
    }
    if (e.type === 'up') {
      this.held = null
      if (!h.up) { if (this.still) { if (this.poked && Date.now() - this.poked < 1500) this.trick(); else this.play('poke'); this.poked = Date.now() } return true }
      h.arm.home = true; this.lean = h.lean
      const v = { x: clamp(h.vx, -1500, 1500), y: clamp(h.vy, -1400, 900) }
      if (!this.roam || !this.thrown(v, { x, y })) this.fall = { vx: v.x, vy: v.y, t: 0 }
    }
    return true
  }
  // You hold the end of his arm, and he hangs from it: a weight on something stretchy.
  swing(dt) {
    const h = this.held, n = Math.max(1, Math.ceil(dt / .004)), t = dt / n
    h.rope += (38 - h.rope) * Math.min(1, dt * 5)
    for (let i = 0; i < n; i++) {
      const dx = h.x - h.cx, dy = h.y - h.cy, d = Math.hypot(dx, dy) || 1, over = d - h.rope
      let ax = 0, ay = 2100
      if (over > 0) { const f = over * 330 - (h.vx * dx + h.vy * dy) / d * 13; ax += dx / d * f; ay += dy / d * f }
      h.vx = clamp((h.vx + ax * t) * (1 - 2.6 * t), -1900, 1900); h.vy = clamp((h.vy + ay * t) * (1 - 2.6 * t), -1900, 1900)
      h.cx = clamp(h.cx + h.vx * t, 18, this.w - 18); h.cy = clamp(h.cy + h.vy * t, this.top + 18, this.h - HALF)
    }
    const dx = h.x - h.cx, dy = h.y - h.cy, d = Math.hypot(dx, dy), k = Math.min(1, dt * 16)
    this.x = h.cx; this.y = h.cy; h.lean += (clamp(Math.atan2(dx, -dy) * 57.3, -75, 75) * Math.min(1, d / 24) - h.lean) * k; this.lean = h.lean
    h.e += (clamp((d - 36) / 150, 0, .3) - h.e) * k; this.give.v = h.e; this.give.s = 0; this.way = Math.atan2(dy, dx) * 57.3
    Object.assign(h.arm, { x: h.x, y: h.y, taut: Math.min(1, d / 40) })
  }
  drop(dt) {
    const f = this.fall, before = this.y; f.t += dt; f.vy += 1900 * dt; this.x += f.vx * dt; this.y += f.vy * dt
    if (this.x < 18 || this.x > this.w - 18) { this.x = clamp(this.x, 18, this.w - 18); f.vx *= -.55 }
    if (this.y < this.top + 18) { this.y = this.top + 18; f.vy = Math.abs(f.vy) * .3 }
    let spot = null
    if (f.vy > 0) for (const s of this.solid) if (s.words && this.x > s.l + 6 && this.x < s.r - 6 && before + HALF <= s.t + 2 && this.y + HALF >= s.t && this.free(this.x, s.t - HALF - .5)) spot = { x: this.x, y: s.t - HALF - .5, on: { l: s.l, r: s.r, h: s.b - s.t }, dy: -HALF - .5 }
    if (!spot && this.y >= this.h - HALF) spot = { x: this.x, y: this.h - HALF, floor: true, behind: this.hits(this.x, this.h - HALF) }
    this.lean = clamp(f.vx / 30, -24, 24)
    if (!spot) return
    this.spot = spot; this.x = spot.x; this.y = spot.y; this.slide = 0; this.fall = null; this.give.v = 0; this.give.s = -Math.min(9, f.vy * .009); this.lost = Boolean(spot.floor && this.x < this.edge); this.play(f.vy > 1150 ? any(['splat', 'dizzy']) : 'land'); this.next = between(6, 12)
  }
  // Longer when he's quick, and a wobble when he lands, like something made of goo.
  stretch(dt) {
    if (this.held?.up) return
    const v = this.fall ?? (this.go ? this : null), speed = v ? Math.hypot(v.vx || 0, v.vy || 0) : 0
    this.give.to = speed > 20 ? Math.min(.26, speed / 2700) * (this.pose ? .25 : 1) : 0
    if (speed > 60) this.way = Math.atan2(v.vy, v.vx) * 57.3
    this.give.step(Math.min(dt, .05)); this.give.v = clamp(this.give.v, -.24, .34)
    if (!speed && Math.abs(this.give.v) < .012 && Math.abs(this.give.s) < .1) this.give.v = this.give.s = 0
  }
  // ---- one tick ----
  tick(dt) {
    const s = this.surface
    if (!this.w || this.away) return
    if (s.isMotionReduced) { this.inside = this.job = null; if (this.leaving) return this.gone(); this.slide = 0; this.go = this.fall = this.plan = this.reply = this.cheer = null; this.spot = this.home(); this.x = this.spot.x; this.y = this.spot.y; this.clip = 'breathe'; this.t = 0; this.lean = 0; this.arms.tugs = []; return }
    this.quiet = this.working ? 0 : this.quiet + dt
    // Small steps, however long the app took: the goo springs, and big steps would shake it.
    if (this.inside) return this.wade(dt)
    if (this.slide) { const d = Math.abs(this.slide) < .5 ? this.slide : clamp(this.slide * (1 - Math.exp(-dt * 20)), this.go ? -14 : -40, this.go ? 14 : 40); this.slide -= d; this.move(d) }
    const c = { x: this.x, y: this.y, r: 15 }, flew = this.lean || 0
    this.lastTrick += dt; this.stretch(dt)
    if (this.reply) this.answer()
    if (this.go) {
      const q = this.go.step(dt, c, this.arms)
      // A wall he slides down can end below the top of the message box. He doesn't.
      this.x = q.x; this.y = this.go.acts && !this.leaving ? Math.min(q.y, this.h - HALF + (q.ball ? 5.4 : 2)) : q.y; this.vx = q.vx; this.vy = q.vy; this.lean = q.lean ?? clamp((q.vx || 0) / 40, -16, 16); if (!this.go.acts) this.lean = flew + (this.lean - flew) * Math.min(1, dt * 22); this.tense = this.go.tense || 0; this.pose = this.go.pose
      if (this.go.lost && this.leaving) return this.gone()
      if (this.go.lost) {       // nothing clever came to him
        const { vx, vy } = this.go.s
        this.go.let_go(); this.go = this.reply = this.pose = null; this.tense = 0; this.fall = { vx, vy, t: 0 }; this.arms.work(dt, { x: this.x, y: this.y }); return
      }
      const face = q.face === undefined ? (Math.hypot(q.vx, q.vy) > 60 ? (q.vx < -30 ? 'airl' : 'airr') : null) : q.face
      const move = { airl: 'air', airr: 'air', air: 'air', whee: 'whee' }[face] ?? 'breathe', flip = face === 'airl'
      if (this.clip !== move || this.flip !== flip) { this.clip = move; this.flip = flip; this.t = 0; this.queue = [] }
      this.t = (this.t + dt) % (MOVES[move].n / 30)
      if (this.go.done) {
        const hard = this.go.hitAt || 0
        this.go = null; this.pose = null; this.tense = 0; this.vx = this.vy = 0
        if (this.spot.under) return this.gone()
        // The place he was going to isn't there any more: down he falls, to whatever is.
        if (Math.hypot(this.spot.x - this.x, this.spot.y - this.slide - this.y) > 14) { this.slide = 0; this.fall = { vx: 0, vy: 0, t: 0 }; return }
        this.x = this.spot.x; this.y = this.spot.y - this.slide; this.give.v = Math.min(0, this.give.v); this.give.s = -Math.min(9, hard * .009 + 1.5); this.play(this.after || 'land')
        if (this.after === 'stick') this.cheer = { t: 0 }
        if (this.throws.length > 5) { this.throws = []; this.cheer = null; this.queue = ['spike'] }        // that's enough of that
        if (this.spot.hang) this.hangOn(); else if (hard > 500) this.arms.spill(c, 0, -60, 3)
        this.next = this.rest(); this.swings = between(3, 7)
        if (this.spot.on && !this.spot.hang && this.after === 'land' && Math.random() < .5) this.feeling = { t: 0 }
      }
    } else if (this.fall) { this.clip = 'whee'; this.t = (this.t + dt) % 1; this.drop(dt) }
    else if (this.held?.up) { this.t = (this.t + dt) % 1; this.swing(dt) }
    else {
      this.advance(dt)
      this.been[this.band(this.y)] += dt; this.been = this.been.map((n) => n * (1 - dt / 180))
      if (this.cheer) {          // nailed it: both arms up
        this.cheer.t += dt
        if (!this.cheer.arms && this.cheer.t > .24) this.cheer.arms = [-1, 1].map((k) => this.arms.tug(c, c.x + k * 19, c.y - 21, .13))
        if (this.cheer.t > 1.15) { this.cheer.arms?.forEach((a) => { a.home = true }); this.cheer = null }
      }
      if (this.feeling) this.feel(dt)
      // Hanging there, he gives himself a push now and then.
      if (this.spot.hang && !this.sway && !this.asleep && s.isWindowFocused && (this.swings -= dt) < 0) { this.sway = between(.6, 1); this.swings = this.quiet > 150 ? 20 : between(3, 7) }
      if (this.sway > 0) { this.sway = Math.max(0, this.sway - dt * .5); this.lean = Math.sin(this.sway * 16) * 13 * this.sway ** 2 }
      else if (this.lean) this.lean = Math.abs(this.lean) < 1 ? 0 : this.lean * Math.exp(-dt * 20)
      for (const a of this.arms.tugs) if (a.stay) a.taut = 1
      if (this.later && (this.later -= dt) <= 0) { this.later = 0; this.trick() }
      if (this.plan) this.think()
      else if (this.intent) {
        if ((this.intent.t -= dt) <= 0) { const { spot } = this.intent; this.intent = null; if (this.free(spot.x, spot.y)) this.travel(spot) }
      } else {
        // Text where he is? Wait a moment, in case it's only passing, then make room.
        this.covered = this.lost || (!this.spot.behind && this.hits(this.x, this.y, -2)) ? this.covered + dt : 0
        if (this.covered > .35) { this.covered = 0; this.flee() }
        else if (this.roam && (s.isWindowFocused || this.working) && !this.asleep && (this.next -= dt) <= 0 && !this.queue.length && !this.feeling && (this.clip === 'breathe' || this.clip === 'work')) {
          if (this.quiet > SHOW_OFF && !this.shown) { this.shown = true; this.trick('run') }
          else if (this.spot.floor && !this.working && Math.random() < .2) { const left = this.x - 46 > this.edge + 34 && this.free(this.x - 46, this.y), side = this.free(this.x + 92, this.y) ? '' : '<'; if (side && !(left && this.x - 92 > this.edge + 34 && this.free(this.x - 92, this.y))) this.wander(); else this.play(`step${side}`, `step${side}`); this.next = between(4, 8) }
          else { this.next = this.working ? between(9, 18) : 6; if (!this.working && this.lastTrick > this.gap && Math.random() < .6) this.trick(); else this.wander() }
        }
        if (!this.roam && !this.spot.floor && this.still) this.travel(this.home())
      }
      if (this.quiet < 5) this.shown = false
    }
    this.arms.follow(c, 0, dt); this.arms.work(dt, { x: this.x, y: this.y })
  }
  gone() { this.go = null; this.away = true; this.leaving = false; this.arms.tugs = []; this.arms.drops = []; this.intent = this.feeling = null; this.surface.post({ gone: true }) }
  get busy() { return !this.still || Boolean(this.inside) || Boolean(this.slide) || Math.abs(this.lean) > 0 || !this.arms.tugs.every((a) => a.stay && a.t === 1 && a.hit <= 0) || this.arms.drops.length > 0 || this.sway > 0 || Boolean(this.plan) || Boolean(this.feeling) || this.give.v !== 0 || Boolean(this.cheer) || this.clip === 'step' }
  // ---- drawing ----
  draw() {
    if (this.inside) return this.drawInside()
    const fast = !this.still
    const { Box } = this.surface.elements, name = this.pose ? 'flip' : this.clip, flip = this.pose ? this.pose.name === 'flipl' : this.flip
    const i = this.pose ? this.pose.frame : pictureAt(name, this.t * 30), lean = Math.round((this.lean || 0) / 3) * 3
    // In the air he's stretched along his way. On his feet the same spring squashes him against the floor.
    const free = !this.still || this.held?.up, e = this.give.v, long = free ? Math.round(clamp(e, 0, .34) / .06) * .06 : 0, way = long ? (Math.round(this.way / 15) * 15 + 360) % 180 : 0, flat = free ? 0 : Math.round(e / .03) * .03
    const press = clamp(Math.abs(this.tense || 0), 0, 1.5), sx = (1 + press * .09) * (1 - flat * .6), sy = (1 - press * .11) * (1 + flat)
    // Hanging from a line he swings under it, not on the spot.
    const X = this.x - (this.still && this.sway > 0 && this.spot?.hang && !this.spot.hang.x ? lean * .36 : 0)
    const behind = this.solid.filter((s) => s.words && X + 28 > s.l && X - 26 < s.r && this.y + 20 > s.t && this.y - 34 < s.b)
    if (this.y > this.h - HALF + 5.5) behind.push({ l: -1e6, r: 1e6, t: this.h, b: this.h + 200 })      // the message box is in front of him
    const paint = (list, ox, oy) => list.map(([x, y, w, h, c]) => Box({ position: 'absolute', left: near((x * sx + ox) * DOT), top: near((y * sy + oy) * ROW), width: near((w * sx + .45) * DOT), height: near((h * sy + .45) * ROW), backgroundColor: COLOURS[fast && c === 1 ? 2 : c] }))
    let body, at
    if (behind.length) {
      const dots = turned(pictures(name)[i], lean, flip, long, way), l = X - BIG / 2, t = this.y - BIG / 2
      for (const s of behind) for (let y = Math.max(0, Math.floor(s.t - t)); y < Math.min(BIG, s.b - t); y++) for (let x = Math.max(0, Math.floor(s.l - l)); x < Math.min(BIG, s.r - l); x++) dots[y * BIG + x] = 0
      body = paint(boxes(fast ? plainly(dots) : dots, BIG, BIG), 0, 0); at = OFF
    } else {
      const key = `${name}${i}${flip ? '<' : ''}${lean},${sx.toFixed(2)},${sy.toFixed(2)},${long.toFixed(2)}/${way}${fast ? 'f' : ''}`
      body = this.cache.get(key); at = lean || flip || long ? OFF : { x: 0, y: 0 }
      if (!body) {
        const [dots, size, high] = lean || flip || long ? [turned(pictures(name)[i], lean, flip, long, way), BIG, BIG] : [pictures(name)[i], W, H]
        // he squashes against the floor, not in the air
        body = paint(boxes(fast ? plainly(dots) : dots, size, high), (MID.x + at.x) * (1 - sx), (MID.y + at.y + HALF) * (1 - sy))
        this.cache.set(key, body); if (this.cache.size > 160) this.cache.delete(this.cache.keys().next().value)
      }
    }
    // His arms and the bits that fly off him, never over the words.
    const { tugs, drops } = this.arms, clear = ([x, y, w, h]) => !this.solid.some((s) => s.words && x + w / 2 > s.l && x + w / 2 < s.r && y + h / 2 > s.t && y + h / 2 < s.b)
    const goo = tugs.flatMap((a) => {
      const d = Math.hypot(a.x - X, a.y - this.y) || 1, sag = (1 - (a.taut || 0)) * Math.min(12, d * .12), wave = a.t < 1 ? Math.sin(a.t * 8) * 11 * (1 - a.t) : 0
      return gooArm(X, this.y, a.x, a.y, wave + sag * (a.x - X) / d, 1.7, 3.4 + (a.hit || 0) * 1.4)
    })
    for (const p of drops) goo.push(...gooBit(p.x, p.y, p.r + .6))
    const put = gooPut(Box), extra = goo.filter(clear).map(put)
    return Box({ width: '100%', height: '100%', children: [...extra, Box({ key: 'zonko', position: 'absolute', left: near((X - MID.x - at.x) * DOT), top: near((this.y - MID.y - at.y) * ROW), width: near((at === OFF ? BIG : W) * DOT), height: near((at === OFF ? BIG : H) * ROW), children: body })] })
  }
  // Him and the line as one piece of goo, with the words written on it again, since it covers them.
  drawInside() {
    const g = this.inside, { Box, Text } = this.surface.elements, put = gooPut(Box)
    const out = gooBoxes(g.goo, this.h).map(put), { l, r, y } = g.row, from = l + 12, room = Math.floor((r - 46 - from) * DOT), words = g.settled ? inShort(this.words ?? '', room) : ''
    if (words && Text && room > 5) out.push(Box({ key: 'words', position: 'absolute', left: near(from * DOT), top: near((y - 12) * ROW), width: room, height: 1.5, overflow: 'hidden', children: [
      Box({ position: 'absolute', left: 0, top: .25, width: room, height: 1, children: [Text({ color: '#e9eef4', wrap: 'truncate-end', children: [words] })] })] }))
    // The same pair of eyes as long as they look the same, only moved.
    const lid = Math.round(clamp(g.lid.v, 0, .9) * 12) / 12, key = `eyes${lid}${g.glad}`, ey = g.ey.v + g.gy.v
    let eyes = this.cache.get(key)
    if (!eyes) this.cache.set(key, eyes = gooEyes(12, 8, lid, g.glad).map(put))
    if (ey + 6 < this.h) out.push(Box({ key: 'eyes', position: 'absolute', left: near((g.ex.v + g.gx.v - 12) * DOT), top: near((ey - 8) * ROW), width: near(24 * DOT), height: near(16 * ROW), children: eyes }))
    return Box({ width: '100%', height: '100%', children: out })
  }
  look() { if (this.inside) return `in${this.inside.time}`; return `${this.x?.toFixed(1)},${this.y?.toFixed(1)},${this.pose ? this.pose.name + this.pose.frame : this.clip + this.flip + pictureAt(this.clip, this.t * 30)},${Math.round((this.lean || 0) / 3)},${(this.tense || 0).toFixed(1)},${this.give.v.toFixed(2)}` }
}

// The app's own words are in narrower letters than his, so they don't always fit. Then what's in brackets goes first, and after that
// whole words from the end.
function inShort(words, room) {
  let text = words.trim()
  if (text.length > room) text = text.replace(/\s*\([^)]*\)?\s*$/, '')
  if (text.length <= room) return text
  const cut = text.slice(0, room - 1), space = cut.lastIndexOf(' ')
  return `${(space > room * .5 ? cut.slice(0, space) : cut).replace(/[\s,;:(-]+$/, '')}…`
}

// By a question he stopped a command for: out of a flat puddle he rises, wide awake, with orange eyes. The app takes away everything
// that floats over the chat while a question is open, so there he's drawn in the row above the message box.
const PUDDLE = { wide: 105, high: 96 }
function Sitting(surface) {
  const { Box } = surface.elements
  if (!surface.state) {
    const born = Date.now()
    surface.every(66, () => { if (!surface.isMotionReduced && surface.isWindowFocused) surface.setState({ t: (Date.now() - born) / 1000 }) })
    surface.setState({ t: 0 })
    surface.post({ sat: true })
    return Box({ width: '100%', height: '100%', children: [] })
  }
  const t = surface.isMotionReduced ? 3 : surface.state.t, { wide, high } = PUDDLE, mid = wide / 2, floor = high - 9
  const up = 1 - Math.exp(-t * 5) * Math.cos(t * 11), hop = Math.sin(t * 2.4) * 1.3, y = floor - 31 * clamp(up, 0, 1.3) - hop, out = 1 - Math.exp(-t * 6)
  const goo = { body: { x: mid, y, r: 6 + 17 * Math.min(1, out) }, box: { x: mid, y: floor, w: 20 + 72 * out, h: 12, r: 6 }, drops: [{ x: mid, y: floor - 6, r: 13 * out, l: 6, w: 0 }], wob: .5, time: t * .25 }
  const blink = t % 3.4 > 3.28 ? .9 : 0
  const put = gooPut(Box)
  return Box({ width: '100%', height: '100%', children: [...gooBoxes(goo, high), ...gooEyes(mid, y - 1, blink, false, [255, 150, 62], 1.45, 5)].map(put) })
}

export default function Roamer(props, surface) {
  if (props.sit) return Sitting(surface)
  const { Box } = surface.elements
  if (!surface.state) {
    const zonko = new Zonko(surface)
    zonko.heard = props.seen ?? props.n ?? 0      // a moment from while he was away still counts
    let last = Date.now(), wait = 0, seen = '', where = ''
    zonko.drawn = true; zonko.from = undefined; zonko.at = props.at; zonko.hidden = Boolean(props.tuck)
    surface.onPointer((e) => zonko.pointer(e))
    // Looked at often, so that the next drawing starts as soon as the last one is up. Waiting for a fixed beat made him miss every other one.
    surface.every(15, () => {
      const now = Date.now()
      if (now - last < 26) return
      // He only moves on once the last move has been drawn, and never further than his own width at a time. On a busy computer he gets
      // slower that way, where he used to be somewhere else all of a sudden.
      if (!zonko.drawn && now - last < 1000) return
      const going = zonko.fall ?? (zonko.go ? zonko : null), speed = going ? Math.hypot(going.vx || 0, going.vy || 0) : 0, dt = Math.min(zonko.inside ? .3 : .05, (now - last) / 1000, 34 / Math.max(1, speed))
      if (!surface.isWindowFocused && zonko.still && !zonko.inside && !zonko.working) { last = now; return }      // the person is in another window, and there's nothing to see
      if (!zonko.busy && !zonko.held && now - last < (SLOW.includes(zonko.clip) ? 95 : 40)) return                // sitting still takes fewer looks
      if (zonko.busy) zonko.beat += (clamp(now - last, 20, 140) - zonko.beat) * .12
      const passed = zonko.busy ? dt : Math.min(.25, (now - last) / 1000)
      last = now
      zonko.tick(passed)
      // Where he sits, in case the app puts him away and brings him right back.
      if (zonko.still && !zonko.slide && !zonko.away) { const at = { x: Math.round(zonko.x), up: Math.round(zonko.h - zonko.y) }; if (`${at.x},${at.up}` !== where) { where = `${at.x},${at.up}`; surface.post({ at }) } }
      const look = zonko.look()
      if (look !== seen || zonko.arms.tugs.some((a) => !a.stay || a.hit > 0) || zonko.arms.drops.length) { seen = look; zonko.drawn = false; surface.setState({ zonko, n: ++wait }) }
    })
    surface.setState({ zonko, n: 0 })
    surface.post({ ready: true })
    return Box({ width: '100%', height: '100%', children: [] })
  }
  const { zonko } = surface.state
  zonko.surface = surface; zonko.drawn = true
  if (zonko.working !== Boolean(props.working)) { zonko.working = Boolean(props.working); if (zonko.working) zonko.wake() }
  zonko.roam = props.roam !== false
  zonko.edge = (props.margin ?? 0) / DOT
  if (props.line?.words) zonko.words = props.line.words
  zonko.measure()
  if (zonko.w && Boolean(props.tuck) !== Boolean(zonko.leaving || zonko.away)) { if (!props.tuck) zonko.enter(); else zonko.leave() }
  // What the command he's in is up to. Without one he comes out again.
  const job = props.line ?? null
  if (zonko.w && !props.tuck) {
    if (zonko.inside) zonko.job = job?.state === 'out' ? null : job
    else if (job?.state === 'in' && job.play !== zonko.went) { zonko.dive(job); if (zonko.job) zonko.went = job.play }
  }
  if (!zonko.w || !zonko.h) return Box({ width: '100%', height: '100%', children: [] })
  if (props.n !== undefined && props.n !== zonko.heard) { zonko.heard = props.n; surface.post({ heard: props.n }); if (props.kind) zonko.moment(props.kind) }
  return zonko.away ? Box({ width: '100%', height: '100%', children: [] }) : zonko.draw()
}
