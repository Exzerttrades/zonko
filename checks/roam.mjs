// node checks/roam.mjs [roamer.js]: lets him live in a made-up chat, throws him about, and reports how much he costs and where he's been.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const from = path.resolve(process.argv[2] ?? new URL('../zonko/hooks/roamer.js', import.meta.url).pathname)
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'zonko-')), 'roamer.mjs')
fs.copyFileSync(from, file)
let now = 1e12
const real = Date.now
const count = (n) => (n && typeof n === 'object' ? 1 + (n.children ?? []).reduce((s, c) => s + count(c), 0) : 0)
let seed = 1
Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
const { default: Roamer } = await import(pathToFileURL(file))
const CW = 7, CH = 16

function world({ width = 900, height = 620, cut = 0, lines = 13 } = {}) {
  const text = Array.from({ length: lines }, (_, i) => ({ x: 110 / CW, y: (30 + i * 44) / CH, columns: (180 + (i * 137) % 430) / CW, rows: 20 / CH, kind: 'conversation' })).filter((b) => b.y * CH < height - 60)
  const beneath = [...(cut ? [{ x: 0, y: 0, columns: width / CW, rows: cut / CH, kind: 'interface' }] : []), ...text]
  const w = { timers: [], draws: 0, boxes: [], ms: 0, dirty: false }
  const surface = { elements: { Box: (p) => p, Text: (p) => p }, state: undefined, setState(v) { surface.state = v; w.dirty = true }, columns: width / CW, rows: height / CH, beneath, isWindowFocused: true, isMotionReduced: false, every(ms, f) { w.timers.push({ ms, f, at: 0 }) }, onPointer(f) { w.point = f }, post() {} }
  const props = { n: 0, working: false, roam: true, margin: 14 }
  const draw = () => { w.dirty = false; const t = performance.now(); const tree = Roamer(props, surface); w.ms += performance.now() - t; w.draws++; w.boxes.push(count(tree)) }
  draw(); draw()
  w.z = () => surface.state.zonko
  w.step = (ms) => { now += ms; for (const t of w.timers) { t.at += ms; if (t.at >= t.ms - 1) { t.at = 0; Date.now = () => now + (performance.now() - start); const start = performance.now(); t.f(); Date.now = () => now } } if (w.dirty) draw() }
  return Object.assign(w, { cut, width, height })
}
Date.now = () => now

let bad = 0
const check = (z, w, label) => { if (z.still) w.up = true; if (w.up && !(z.x >= 10 && z.x <= w.width - 10 && z.y >= w.cut + 8 && z.y <= w.height)) { bad++; if (bad < 6) console.log('outside', label, z.x.toFixed(), z.y.toFixed(), z.go?.at) } }
// Living.
const all = { draws: 0, boxes: [], ms: 0 }, high = [], tricks = {}
for (let s = 1; s <= 6; s++) {
  seed = s * 7919; const w = world({ cut: s === 6 ? 200 : 0 }), z = w.z(); let was = null
  for (let i = 0; i < 30 * 240; i++) { w.step(1000 / 30); check(z, w, 'living'); if (i % 30 === 0) high.push(z.y / w.height); if (z.past?.[0] && z.go !== was && z.go?.acts) tricks[z.past[0]] = (tricks[z.past[0]] ?? 0) + 1; was = z.go; if (z.still && !z.held && z.spot && !z.spot.behind && !z.lost && z.covered > 1) bad++ }
  all.draws += w.draws; all.boxes.push(...w.boxes); all.ms += w.ms
}
all.boxes.sort((a, b) => a - b)
console.log(`living 24 minutes: ${(all.draws / 1440).toFixed(1)} drawings a second, boxes each ${all.boxes[all.boxes.length >> 1]} middle, ${all.boxes[Math.floor(all.boxes.length * .95)]} high, ${all.boxes.at(-1)} most; ${(all.boxes.reduce((a, b) => a + b, 0) / 1440).toFixed()} boxes a second, ${(all.ms / all.draws).toFixed(2)} ms a drawing`)
console.log('height, share of time from the top quarter down:', [0, 1, 2, 3].map((q) => Math.round(100 * high.filter((y) => Math.min(3, Math.floor(y * 4)) === q).length / high.length) + '%').join(' '), ' tricks', JSON.stringify(tricks))
// Thrown.
const answers = {}; let landed = 0, long = 0; const n = 160
for (let i = 0; i < n; i++) {
  seed = 100 + i * 31; const w = world({ cut: i % 4 ? 0 : 160 }), z = w.z(); for (let k = 0; k < 45; k++) w.step(33)
  const a = i / n * 6.283 * 7, v = 380 + (i * 97) % 900, cell = (x, y) => ({ x: Math.floor(x / CW), y: Math.floor(y / CH), fine: { x: x / CW, y: y / CH }, button: 'left' })
  let x = z.x, y = z.y; w.point({ type: 'down', ...cell(x, y) }); for (let k = 0; k < 14; k++) { x += (450 - x) * .3; y += (340 - y) * .3; w.step(16); w.point({ type: 'move', ...cell(x, y) }) }
  for (let k = 0; k < 5; k++) { x += Math.cos(a) * v * .016; y += Math.sin(a) * v * .016; w.step(16); w.point({ type: 'move', ...cell(x, y) }) }
  w.point({ type: 'up', ...cell(x, y) }); let t = 0
  for (; t < 30 * 12 && (!z.still || t < 2); t++) { w.step(1000 / 30); check(z, w, 'thrown') }
  if (z.still) landed++; if (t > 30 * 8) long++
  const kind = z.tossed?.[0] ?? 'only a fall'; answers[kind] = (answers[kind] ?? 0) + 1
}
console.log(`thrown ${n} times: came down ${landed}, took over 8 s ${long}; answers`, JSON.stringify(answers))
console.log(bad ? `${bad} problems` : 'no problems')
process.exitCode = bad || landed < n ? 1 : 0
