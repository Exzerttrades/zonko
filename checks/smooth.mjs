// node checks/smooth.mjs [roamer.js] [-v]: lets him live while the chat scrolls, grows, resizes and draws slowly,
// and reports every time he's somewhere else without having moved there.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const args = process.argv.slice(2), loud = args.includes('-v'), given = args.find((a) => a !== '-v')
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'zonko-')), 'roamer.mjs')
fs.copyFileSync(given ?? new URL('../zonko/hooks/roamer.js', import.meta.url).pathname, file)
let now = 1e12, seed = 1
const real = Date.now
Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
const { default: Roamer } = await import(pathToFileURL(file))
const CW = 7, CH = 16, FAR = 60      // dots between two drawings: about one picture of him
const any = (l) => l[Math.floor(Math.random() * l.length)]

// One chat. lines are kept by their distance from the bottom, as the app does, since the message box stays where it is.
function chat(slow) {
  let width = 900, height = 620, lines = Array.from({ length: 40 }, (_, i) => ({ up: 40 + i * 44, w: 180 + (i * 137) % 430, h: i % 4 === 1 ? 42 : 20 }))
  const w = { timers: [], dirty: false, jumps: [], twitches: [], track: [], draws: 0, plays: 0 }
  const s = { elements: { Box: (p) => p, Text: (p) => p }, isWindowFocused: true, isMotionReduced: false, setState(v) { s.state = v; w.dirty = true }, every(ms, f) { w.timers.push({ ms, f, at: 0 }) }, onPointer() {}, post(m) { if (m.at) props.at = m.at } }
  const props = { n: 0, working: false, roam: true, margin: 14 }
  const place = () => { s.columns = width / CW; s.rows = height / CH; s.beneath = lines.map((l) => ({ x: 110 / CW, y: (height - l.up - l.h) / CH, columns: l.w / CW, rows: l.h / CH, kind: 'conversation' })).filter((b) => b.y * CH > -30 && b.y * CH < height - 24) }
  let why = 'start', seen = null
  const draw = () => {
    w.dirty = false; const tree = Roamer(props, s), z = s.state?.zonko; w.draws++
    if (!z?.w) return
    if (!tree.children?.length) { seen = null; return }
    const at = { x: z.x, y: z.y - height, t: now, what: z.go ? z.go.constructor.name + ' ' + z.go.at : z.clip }
    if (seen) {
      const d = Math.hypot(at.x - seen.x, at.y - seen.y), scrolled = w.moved || 0
      w.track.push(d)
      const last = w.track.slice(-3)       // still, a small hop, still again: that's a twitch
      if (last.length === 3 && last[0] < 1 && last[1] > 9 && last[2] < 1 && !/scroll|text|answer$/.test(why)) w.twitches.push(`${why}: ${at.what} ${last[1].toFixed(0)}`)
      if (d > FAR + Math.abs(scrolled)) w.jumps.push({ d: Math.round(d), why, was: seen.what, now: at.what })
    }
    else if (at.y < 20 ) w.jumps.push({ d: 0, why, was: 'nothing', now: at.what })      // he may only come up from behind the message box
    w.moved = 0; seen = at
  }
  place(); draw(); draw()
  let left = 0
  w.step = () => {
    now += 1000 / 60
    for (const t of w.timers) if ((t.at += 1000 / 60) >= t.ms - 1) { t.at = 0; const start = performance.now(); Date.now = () => now + performance.now() - start; t.f(); Date.now = () => now }
    if (w.dirty && --left <= 0) { left = slow; draw() }
  }
  const change = (name, f) => { why = name; f(); place(); draw() }
  w.events = [
    () => { const d = any([-1, 1]) * 100; for (let i = 0; i < 6; i++) { change('scroll', () => { for (const l of lines) l.up += d / 6; w.moved = d / 6 }); w.step(); w.step() } },
    () => { const h = any([20, 42, 64]); change('new text', () => { for (const l of lines) l.up += h + 24; lines.unshift({ up: 40, w: 200 + Math.random() * 400, h }); w.moved = h + 24 }) },
    () => change('long answer', () => { for (const l of lines) l.up += 700 }),
    () => change('window', () => { width = any([560, 720, 900, 1100]); height = any([420, 620, 800]) }),
    () => change('taller', () => { height += any([-24, 24]) }),
    () => change('same lines', () => { lines = lines.map((l) => ({ ...l, w: 430 })) }),
    () => { change('question', () => { props.tuck = true }); for (let i = 0; i < 180 + slow * 30; i++) w.step(); if (!s.state.zonko.away) w.jumps.push({ d: 0, why: 'question', was: 'still out', now: 'seconds later' }); change('answered', () => { props.tuck = false }) },
    // Into a command's line, a thumbs up or not, and out again. He has to be seen in there every time.
    () => {
      const wait = (ms) => { for (let i = 0; i < ms / 16.7; i++) w.step() }, play = ++w.plays
      lines = lines.filter((l) => l.up > 60 || l.up + l.h < 24); lines.push({ up: 40, w: any([90, 190, 320, 480]), h: 20 })       // a running command always has its line
      change('command', () => { props.line = { state: 'in', play, words: 'Running the tests of this project' } }); wait(1700 + slow * 130)
      if (!s.state.zonko.inside && !s.state.zonko.spot?.into) w.jumps.push({ d: 0, why: 'command', was: 'not in the line', now: 'seconds later' })
      change('command done', () => { props.line = { state: any(['ok', 'out']), play: play + .5 } }); wait(900)
      change('command over', () => { props.line = null }); wait(1500 + slow * 60)
      if (s.state.zonko.inside) w.jumps.push({ d: 0, why: 'command over', was: 'still in the line', now: 'seconds later' })
    },
    () => { if (s.state.zonko.still && !s.state.zonko.slide) { s.state = undefined; w.timers = []; why = 'drawn anew'; draw(); draw() } },
    () => change('trick', () => { props.n++; props.kind = any(['trick', 'tests', 'learned', 'notice', 'count']) }),
  ]
  w.z = () => s.state.zonko
  return w
}
Date.now = () => now
let bad = 0
for (const [name, slow] of [['drawn 30 times a second', 0], ['drawn 10 times a second', 6], ['drawn 4 times a second', 15]]) {
  const jumps = [], twitches = [], all = []; let draws = 0
  for (let r = 1; r <= 8; r++) {
    seed = r * 6151; const w = chat(slow)
    for (let i = 0; i < 60 * 180; i++) { w.step(); if (Math.random() < 1 / 200) any(w.events)() }
    jumps.push(...w.jumps); twitches.push(...w.twitches); all.push(...w.track); draws += w.draws
  }
  all.sort((a, b) => b - a); bad += jumps.length
  console.log(`${name}: ${jumps.length} jumps and ${twitches.length} twitches in 24 minutes, ${(draws / 1440).toFixed(1)} drawings a second, furthest between two ${all[0].toFixed(0)} dots`)
  const by = {}; for (const j of jumps) { const k = `${j.why}: ${j.was} > ${j.now}`; (by[k] ??= []).push(j.d) }
  if (loud) console.log('  ', twitches.slice(0, 8).join(' | '))
  if (loud) for (const [k, v] of Object.entries(by).sort((a, b) => b[1].length - a[1].length).slice(0, 14)) console.log('  ', v.length, k, v.slice(0, 5).join(' '))
}
process.exitCode = bad ? 1 : 0
