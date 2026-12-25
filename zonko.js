// Plays Zonko's rendered animation: 336 frames, 24 a second, six to a picture (three across, two down)
// in motion/00.webp to motion/55.webp. To use a new render, replace those files.
const Zonko = (() => {
  const canvas = document.getElementById('zonko'), ctx = canvas.getContext('2d')
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  // from: first frame, to: last frame, loop: frames to repeat once he gets there
  const MOVES = {
    asleep: { from: 0, to: 60, loop: [0, 60] },
    wake: { from: 36, to: 97 },
    one: { from: 98, to: 112 },
    two: { from: 113, to: 130 },
    learned: { from: 131, to: 200, loop: [168, 200], swing: true },
    alert: { from: 201, to: 266, loop: [242, 266], swing: true },
    doze: { from: 270, to: 335, loop: [0, 60] },
  }
  let sheets = null, frame = 36, step = 1, move = null, wanted = 'wake', visible = true, clock = 0
  const cache = new Map()
  const get = (i) => {
    const n = Math.floor(i / 6)
    const kept = cache.get(n)
    if (kept) { cache.delete(n); cache.set(n, kept) } else {
      cache.set(n, sheets[n].then((blob) => createImageBitmap(blob)))
      if (cache.size > 4) { const [old, bitmap] = cache.entries().next().value; cache.delete(old); bitmap.then((b) => b.close()) }
    }
    return cache.get(n)
  }
  const paint = (sheet, i) => {
    ctx.clearRect(0, 0, 880, 720)
    ctx.drawImage(sheet, i % 3 * 880, Math.floor(i % 6 / 3) * 720, 880, 720, 0, 0, 880, 720)
  }
  const next = (i) => {
    if (!move) return i
    const [a, b] = move.loop ?? []
    if (move.looping) {
      if (move.swing) { if (i >= b) step = -1; else if (i <= a) step = 1; return i + step }
      return i >= b ? a : i + 1
    }
    if (i < move.to) return i + 1
    if (!move.loop) return i
    move.looping = true; step = -1
    return move.swing ? i - 1 : a
  }
  const begin = (name) => {
    move = { ...MOVES[name] }; step = 1
    frame = still ? (name === 'alert' ? 250 : name === 'learned' ? 186 : name === 'doze' ? 335 : move.to) : move.from
    if (still) get(frame).then((sheet) => paint(sheet, frame))
  }
  let busy = false
  const tick = async (t) => {
    requestAnimationFrame(tick)
    if (busy || !visible || t - clock < 1000 / 24) return
    clock = Math.max(clock + 1000 / 24, t - 1000 / 24); busy = true
    const now = frame, after = next(now)
    try { paint(await get(now), now); if (after !== now) get((after + 5 * step + 336) % 336) } finally { busy = false }
    if (frame === now) frame = after
  }
  const start = new Image(); start.onload = () => { if (!move) ctx.drawImage(start, 0, 0) }; start.src = 'img/start.webp'
  const files = Array.from({ length: 56 }, (_, n) => fetch(`motion/${String(n).padStart(2, '0')}.webp`).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob() }))
  Promise.all(files).then(() => {
    sheets = files
    begin(wanted)
    if (still) return
    new IntersectionObserver(([e]) => { visible = e.isIntersecting }).observe(canvas)
    requestAnimationFrame(tick)
  }).catch(() => { /* the first picture stays up */ })
  return { play(name) { wanted = name; if (sheets) begin(name) } }
})()
